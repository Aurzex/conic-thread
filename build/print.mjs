import puppeteer from 'puppeteer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const src = path.join(__dirname, 'book.html');
const out = path.join(ROOT, '圆锥曲线教程.pdf');
const chunksDir = path.join(__dirname, '.chunks');
const statePath = path.join(chunksDir, 'state.json');
const MAX_CHUNK_CHARS = 6_850_000;

fs.mkdirSync(chunksDir, { recursive: true });

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`${cmd} 失败 (${r.status})\n${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

function qpdfJson(pdf, args) {
  return JSON.parse(run('qpdf', ['--json=2', ...args, pdf]));
}

async function makeFooterPdf(pdfPath, totalPages, text) {
  const browser = await puppeteer.launch({
    timeout: 180000,
    protocolTimeout: 900000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files', '--disable-gpu', '--font-render-hinting=none'],
  });
  const page = await browser.newPage();
  const pages = Array.from({ length: totalPages }, () => '<div class="pg"></div>').join('');
  const css = `@page { size: A4; margin: 0; } html, body { margin: 0; padding: 0; }
.pg { width: 210mm; height: 296mm; page-break-after: always; }
.pg:last-child { page-break-after: auto; }
body::before { content: ${JSON.stringify(text)}; position: fixed; left: 18mm; bottom: 5mm;
  font-family: "Noto Sans CJK SC", sans-serif; font-size: 7pt; letter-spacing: .04em; color: #5d665d; }`;
  await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${pages}</body></html>`);
  await page.evaluate(async () => { if (document.fonts && document.fonts.ready) await document.fonts.ready; });
  await page.pdf({ path: pdfPath, format: 'A4', printBackground: false });
  await browser.close();
}

// qpdf --empty --pages 只保留主输入的文档级信息，分块书签会丢；
// 这里把各块 outline 的页面引用改写到最终 PDF 的页面对象上，再注入。
function injectOutlines(pdfPaths, finalPdf) {
  const chunkInfos = [];
  let pagesBefore = 0;
  for (const p of pdfPaths) {
    const npages = Number(run('qpdf', ['--show-npages', p]).trim());
    const outlines = qpdfJson(p, ['--json-key=outlines']).outlines || [];
    chunkInfos.push({ offset: pagesBefore, outlines });
    pagesBefore += npages;
  }
  const finalMeta = qpdfJson(finalPdf, ['--json-object=trailer']);
  const maxid = finalMeta.qpdf[0].maxobjectid;
  const catalogRef = finalMeta.qpdf[1]['trailer'].value['/Root'];
  const catalog = qpdfJson(finalPdf, [`--json-object=${catalogRef}`]).qpdf[1][`obj:${catalogRef}`].value;
  const finalPageByPos = new Map(
    qpdfJson(finalPdf, ['--json-key=pages']).pages.map(pg => [pg.pageposfrom1, pg.object])
  );

  let nextId = maxid + 1;
  const rootId = nextId++;
  const allNodes = [];
  const makeNode = (n, offset) => {
    const id = nextId++;
    let dest = null;
    if (Array.isArray(n.dest) && typeof n.dest[0] === 'string' && n.destpageposfrom1 != null) {
      const pageObj = finalPageByPos.get(offset + n.destpageposfrom1);
      if (pageObj) dest = [pageObj, ...n.dest.slice(1)];
    }
    const node = { id, title: n.title || '', dest, open: n.open !== false, kids: [] };
    allNodes.push(node);
    for (const k of (n.kids || [])) node.kids.push(makeNode(k, offset));
    return node;
  };
  const top = [];
  for (const info of chunkInfos) {
    for (const n of info.outlines) top.push(makeNode(n, info.offset));
  }
  if (!top.length) return 0;

  const countDesc = node => node.kids.reduce((s, k) => s + 1 + countDesc(k), 0);
  const link = (children, parentId) => {
    children.forEach((ch, i) => {
      ch.parentId = parentId;
      if (i > 0) ch.prev = children[i - 1].id;
      if (i < children.length - 1) ch.next = children[i + 1].id;
      link(ch.kids, ch.id);
    });
  };
  link(top, rootId);

  const objs = {};
  for (const n of allNodes) {
    const v = { '/Title': 'u:' + n.title, '/Parent': `${n.parentId} 0 R` };
    if (n.dest) v['/Dest'] = n.dest;
    if (n.prev) v['/Prev'] = `${n.prev} 0 R`;
    if (n.next) v['/Next'] = `${n.next} 0 R`;
    if (n.kids.length) {
      v['/First'] = `${n.kids[0].id} 0 R`;
      v['/Last'] = `${n.kids[n.kids.length - 1].id} 0 R`;
      const c = countDesc(n);
      v['/Count'] = n.open ? c : -c;
    }
    objs[`obj:${n.id} 0 R`] = { value: v };
  }
  const rootVal = {
    '/Type': '/Outlines',
    '/First': `${top[0].id} 0 R`,
    '/Last': `${top[top.length - 1].id} 0 R`,
    '/Count': allNodes.length,
  };
  objs[`obj:${rootId} 0 R`] = { value: rootVal };
  catalog['/Outlines'] = `${rootId} 0 R`;
  objs[`obj:${catalogRef}`] = { value: catalog };

  const updPath = path.join(chunksDir, 'outlines.json');
  const tmpOut = path.join(chunksDir, 'outlined.pdf');
  fs.writeFileSync(updPath, JSON.stringify({
    qpdf: [{ jsonversion: 2, maxobjectid: nextId - 1 }, objs],
  }));
  run('qpdf', [finalPdf, `--update-from-json=${updPath}`, tmpOut]);
  fs.renameSync(tmpOut, finalPdf);
  try { fs.unlinkSync(updPath); } catch {}
  return allNodes.length;
}

const html = fs.readFileSync(src, 'utf8');
const printStyle = `<style>
@page { size: A4; margin: 16mm 18mm 18mm; }
body { padding: 0; }
</style>`;
const head = html.slice(0, html.indexOf('</head>')) + printStyle + '</head>';
const tocDiv = html.slice(html.indexOf('<div class="toc">'), html.indexOf('<section'));
const sections = [...html.matchAll(/<section class="doc" data-src="([^"]+)"[\s\S]*?<\/section>/g)]
  .map(m => ({ name: m[1], html: m[0] }));
if (!tocDiv.includes('<div class="toc">') || sections.length === 0) {
  throw new Error('book.html 结构异常：找不到目录或 section.doc');
}

const chunks = [];
const tocStyle = tocDiv.replace('<div class="toc">', '<div class="toc" style="page-break-after:auto">');
chunks.push({
  id: 'toc',
  html: `${head}\n<body>\n${tocStyle}\n</body>\n</html>\n`,
  outline: false,
});

let cur = [];
let curLen = 0;
const flush = () => {
  if (!cur.length) return;
  const n = chunks.length;
  const dummy = n === 1 ? '' : '<section class="doc" style="display:none"></section>\n';
  chunks.push({
    id: `content-${n}`,
    html: `${head}\n<body>\n${dummy}${cur.join('\n')}\n</body>\n</html>\n`,
    outline: true,
  });
  cur = [];
  curLen = 0;
};
for (const s of sections) {
  if (cur.length && curLen + s.html.length > MAX_CHUNK_CHARS) flush();
  cur.push(s.html);
  curLen += s.html.length;
}
flush();

let state = {};
if (fs.existsSync(statePath)) {
  try { state = JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch {}
}
const nextState = {};

const pdfOptions = (pdfPath, outline) => ({
  path: pdfPath,
  timeout: 900000,
  format: 'A4',
  scale: 2 / 3,
  printBackground: true,
  outline,
  displayHeaderFooter: false,
});

const pdfs = [];
let browser = null;
for (const chunk of chunks) {
  const hash = crypto.createHash('sha256').update(chunk.html, 'utf8').digest('hex');
  const htmlPath = path.join(chunksDir, `${chunk.id}.html`);
  const pdfPath = path.join(chunksDir, `${chunk.id}.pdf`);
  if (state[chunk.id] && state[chunk.id].hash === hash && fs.existsSync(pdfPath)) {
    console.log(`[${chunk.id}] 复用缓存 PDF（内容未变）`);
    nextState[chunk.id] = { hash };
    pdfs.push(pdfPath);
    continue;
  }
  fs.writeFileSync(htmlPath, chunk.html);
  if (!browser) {
    console.log('启动 Chromium …');
    browser = await puppeteer.launch({
      timeout: 300000,
      protocolTimeout: 900000,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files',
             '--disable-gpu', '--font-render-hinting=none',
             '--enable-low-end-device-mode',
             '--disable-features=IsolateOrigins,site-per-process'],
    });
  }
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 1600 });
  console.log(`[${chunk.id}] 加载 HTML（${(chunk.html.length / 1e6).toFixed(2)} MB）…`);
  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load', timeout: 900000 });
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  });
  await new Promise(r => setTimeout(r, 400));
  console.log(`[${chunk.id}] 打印 PDF …`);
  await page.pdf(pdfOptions(pdfPath, chunk.outline));
  await page.close();
  console.log(`[${chunk.id}] 完成`);
  nextState[chunk.id] = { hash };
  fs.writeFileSync(statePath, JSON.stringify(nextState, null, 2));
  pdfs.push(pdfPath);
}
if (browser) await browser.close();

const mergedPath = path.join(chunksDir, 'merged.pdf');
const pageArgs = [];
for (const p of pdfs) pageArgs.push(p, '1-z');
console.log('合并 PDF 分块 …');
run('qpdf', ['--empty', '--pages', ...pageArgs, '--', mergedPath]);

const totalPages = Number(run('qpdf', ['--show-npages', mergedPath]).trim());
console.log(`总页数: ${totalPages}`);

const psPath = path.join(chunksDir, 'numbers.ps');
const numsPath = path.join(chunksDir, 'numbers.pdf');
fs.writeFileSync(psPath, `%!PS
<< /PageSize [595.92 841.92] >> setpagedevice
/Helvetica findfont 7 scalefont setfont
0.3647 0.4 0.3647 setrgbcolor
1 1 ${totalPages} {
  /n exch def
  /s n 20 string cvs def
  s stringwidth pop 544.9 exch sub 14.0 moveto
  s show
  showpage
} for
`);
run('gs', ['-q', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite',
  '-dDEVICEWIDTHPOINTS=595.92', '-dDEVICEHEIGHTPOINTS=841.92', '-dFIXEDMEDIA',
  `-sOutputFile=${numsPath}`, psPath]);

const bgPsPath = path.join(chunksDir, 'paper.ps');
const bgPath = path.join(chunksDir, 'paper.pdf');
fs.writeFileSync(bgPsPath, `%!PS
<< /PageSize [595.92 841.92] >> setpagedevice
1 1 ${totalPages} {
  0.960784 0.945098 0.909804 setrgbcolor
  newpath -5 -5 moveto 605 -5 lineto 605 850 lineto -5 850 lineto closepath fill
  showpage
} for
`);
run('gs', ['-q', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite',
  '-dDEVICEWIDTHPOINTS=595.92', '-dDEVICEHEIGHTPOINTS=841.92', '-dFIXEDMEDIA',
  `-sOutputFile=${bgPath}`, bgPsPath]);
const footerPath = path.join(chunksDir, 'footer.pdf');
await makeFooterPdf(footerPath, totalPages, '圆锥曲线教程');
const underPath = path.join(chunksDir, 'under.pdf');
const footPath = path.join(chunksDir, 'foot.pdf');
run('qpdf', [mergedPath, '--underlay', bgPath, '--', underPath]);
run('qpdf', [underPath, '--overlay', footerPath, '--', footPath]);

console.log('写入全局页码 …');
run('qpdf', [footPath, '--overlay', numsPath, '--', out]);
const outlineCount = injectOutlines(pdfs, out);
console.log(`书签: ${outlineCount} 条`);
for (const f of [mergedPath, psPath, numsPath, bgPsPath, bgPath, underPath, footerPath, footPath]) {
  try { fs.unlinkSync(f); } catch {}
}
fs.writeFileSync(statePath, JSON.stringify(nextState, null, 2));

const st = fs.statSync(out);
console.log(`PDF 完成: ${out}`);
console.log(`页数: ${totalPages}`);
console.log(`大小: ${(st.size / 1024 / 1024).toFixed(2)} MB（${st.size} 字节）`);
