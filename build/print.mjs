import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchBrowser } from './browser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const src = path.join(__dirname, 'book.html');
const out = path.join(ROOT, '圆锥曲线教程.pdf');
const chunksDir = path.join(__dirname, '.chunks');
const overlayDir = path.join(chunksDir, 'overlay');
const statePath = path.join(chunksDir, 'state.json');
const MAX_CHUNK_CHARS = 6_850_000;
const PAGE_W = 595.92;
const PAGE_H = 841.92;
const NUMBER_RGB = '0.3647 0.4 0.3647';
const PAPER_RGB = '0.960784 0.945098 0.909804';
const FOOTER_TEXT = '圆锥曲线教程';
const FOOTER_COLOR = '#5d665d';

// ---------- CLI ----------
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`用法: node print.mjs [--fresh]

把 build/book.html 打印为 圆锥曲线教程.pdf。
  --fresh  忽略分块缓存与整体缓存，强制重新打印

分块 PDF 缓存在 build/.chunks/；若 book.html 未变则直接跳过整个打印流程。`);
  process.exit(0);
}
for (const a of argv) {
  if (a !== '--fresh') {
    console.error(`未知参数: ${a}（可用: --fresh, --help）`);
    process.exit(1);
  }
}
const FRESH = argv.includes('--fresh');
if (!fs.existsSync(src)) {
  console.error('找不到 build/book.html，请先运行 node build.mjs（或 node make.mjs）');
  process.exit(1);
}
fs.mkdirSync(chunksDir, { recursive: true });
fs.mkdirSync(overlayDir, { recursive: true });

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

function sha256(s) {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex');
}

async function makeFooterPdf(pdfPath, totalPages, text, browser = null) {
  const ownBrowser = browser ? null : await launchBrowser();
  const b = browser || ownBrowser;
  const page = await b.newPage();
  try {
    const pages = Array.from({ length: totalPages }, () => '<div class="pg"></div>').join('');
    const css = `@page { size: A4; margin: 0; } html, body { margin: 0; padding: 0; }
.pg { width: 210mm; height: 296mm; page-break-after: always; }
.pg:last-child { page-break-after: auto; }
body::before { content: ${JSON.stringify(text)}; position: fixed; left: 18mm; bottom: 5mm;
  font-family: "Noto Sans CJK SC", "Inter", sans-serif; font-size: 7pt; letter-spacing: .04em; color: ${FOOTER_COLOR}; }`;
    await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${pages}</body></html>`);
    await page.evaluate(async () => { if (document.fonts && document.fonts.ready) await document.fonts.ready; });
    await page.pdf({ path: pdfPath, format: 'A4', printBackground: false, timeout: 900000 });
  } finally {
    await page.close();
    if (ownBrowser) await ownBrowser.close();
  }
}

// qpdf --empty --pages 只保留主输入的文档级信息，分块书签会丢；
// 这里把各块 outline 的页面引用改写到最终 PDF 的页面对象上，再注入。
function injectOutlines(pdfPaths, finalPdf, chunkPageCounts) {
  const chunkInfos = [];
  let pagesBefore = 0;
  for (let i = 0; i < pdfPaths.length; i++) {
    const p = pdfPaths[i];
    const outlines = qpdfJson(p, ['--json-key=outlines']).outlines || [];
    chunkInfos.push({ offset: pagesBefore, outlines });
    pagesBefore += chunkPageCounts[i];
  }
  // 先用 --show-object=trailer 毫秒级拿到 /Root，再只请求 catalog 与 trailer，避免整本 JSON 解析。
  const trailerRaw = run('qpdf', ['--show-object=trailer', finalPdf]);
  const rootMatch = trailerRaw.match(/\/Root\s+(\d+)\s+0\s+R/);
  if (!rootMatch) throw new Error('无法从 PDF trailer 解析 /Root');
  const catalogRef = `${rootMatch[1]} 0 R`;
  const finalMeta = qpdfJson(finalPdf, [
    '--json-key=qpdf', '--json-object=trailer', `--json-object=${catalogRef}`,
  ]);
  const maxid = finalMeta.qpdf[0].maxobjectid;
  const catalog = finalMeta.qpdf[1][`obj:${catalogRef}`].value;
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

function artifactPath(name, payload) {
  const key = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
  return path.join(overlayDir, `${name}-${key}.pdf`);
}

async function ensureArtifact(pdfPath, build) {
  if (!FRESH && fs.existsSync(pdfPath)) return false;
  const tmp = `${pdfPath}.tmp`;
  try {
    await build(tmp);
    fs.renameSync(tmp, pdfPath);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  return true;
}

const tStart = performance.now();
const html = fs.readFileSync(src, 'utf8');
const scriptSource = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
const pipelineHash = sha256(html + '\0' + scriptSource);

let state = {};
if (!FRESH && fs.existsSync(statePath)) {
  try { state = JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch {}
}

if (!FRESH && state.published && state.published.hash === pipelineHash && fs.existsSync(out)) {
  const st = fs.statSync(out);
  console.log(`PDF 未变化，跳过打印: ${out}（${(st.size / 1024 / 1024).toFixed(2)} MB）`);
  process.exit(0);
}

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

let browser = null;
const getBrowser = async () => {
  if (!browser) {
    console.log('启动 Chromium …');
    browser = await launchBrowser();
  }
  return browser;
};

const pdfs = [];
let reused = 0;
let rendered = 0;
for (const chunk of chunks) {
  const hash = sha256(chunk.html);
  const htmlPath = path.join(chunksDir, `${chunk.id}.html`);
  const pdfPath = path.join(chunksDir, `${chunk.id}.pdf`);
  if (!FRESH && state[chunk.id] && state[chunk.id].hash === hash && fs.existsSync(pdfPath)) {
    console.log(`[${chunk.id}] 复用缓存 PDF（内容未变）`);
    nextState[chunk.id] = { hash };
    pdfs.push(pdfPath);
    reused++;
    continue;
  }
  fs.writeFileSync(htmlPath, chunk.html);
  const tChunk = performance.now();
  const page = await (await getBrowser()).newPage();
  try {
    await page.setViewport({ width: 1200, height: 1600 });
    console.log(`[${chunk.id}] 加载 HTML（${(chunk.html.length / 1e6).toFixed(2)} MB）…`);
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load', timeout: 900000 });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    console.log(`[${chunk.id}] 打印 PDF …`);
    await page.pdf(pdfOptions(pdfPath, chunk.outline));
  } finally {
    await page.close();
  }
  console.log(`[${chunk.id}] 完成（${((performance.now() - tChunk) / 1000).toFixed(1)}s）`);
  nextState[chunk.id] = { hash };
  fs.writeFileSync(statePath, JSON.stringify(nextState, null, 2));
  pdfs.push(pdfPath);
  rendered++;
}

const pageArgs = [];
const chunkPages = [];
let totalPages = 0;
for (const p of pdfs) {
  pageArgs.push(p, '1-z');
  const n = Number(run('qpdf', ['--show-npages', p]).trim());
  chunkPages.push(n);
  totalPages += n;
}
console.log(`总页数: ${totalPages}`);

// 叠加层（页码 / 纸色 / 页脚）只依赖总页数与颜色，按内容哈希缓存，避免每次重复跑 gs 与 Chromium。
const numbersPath = artifactPath('numbers', { v: 1, totalPages, rgb: NUMBER_RGB, w: PAGE_W, h: PAGE_H });
const numbersBuilt = await ensureArtifact(numbersPath, async tmp => {
  const psPath = path.join(chunksDir, 'numbers.ps');
  fs.writeFileSync(psPath, `%!PS
<< /PageSize [${PAGE_W} ${PAGE_H}] >> setpagedevice
/Helvetica findfont 7 scalefont setfont
${NUMBER_RGB} setrgbcolor
1 1 ${totalPages} {
  /n exch def
  /s n 20 string cvs def
  s stringwidth pop 544.9 exch sub 14.0 moveto
  s show
  showpage
} for
`);
  try {
    run('gs', ['-q', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite',
      `-dDEVICEWIDTHPOINTS=${PAGE_W}`, `-dDEVICEHEIGHTPOINTS=${PAGE_H}`, '-dFIXEDMEDIA',
      `-sOutputFile=${tmp}`, psPath]);
  } finally {
    fs.rmSync(psPath, { force: true });
  }
});

const paperPath = artifactPath('paper', { v: 1, totalPages, rgb: PAPER_RGB, w: PAGE_W, h: PAGE_H });
const paperBuilt = await ensureArtifact(paperPath, async tmp => {
  const psPath = path.join(chunksDir, 'paper.ps');
  fs.writeFileSync(psPath, `%!PS
<< /PageSize [${PAGE_W} ${PAGE_H}] >> setpagedevice
1 1 ${totalPages} {
  ${PAPER_RGB} setrgbcolor
  newpath -5 -5 moveto 605 -5 lineto 605 850 lineto -5 850 lineto closepath fill
  showpage
} for
`);
  try {
    run('gs', ['-q', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite',
      `-dDEVICEWIDTHPOINTS=${PAGE_W}`, `-dDEVICEHEIGHTPOINTS=${PAGE_H}`, '-dFIXEDMEDIA',
      `-sOutputFile=${tmp}`, psPath]);
  } finally {
    fs.rmSync(psPath, { force: true });
  }
});

const footerPath = artifactPath('footer', { v: 1, totalPages, text: FOOTER_TEXT, color: FOOTER_COLOR });
const footerBuilt = await ensureArtifact(footerPath, async tmp => {
  await makeFooterPdf(tmp, totalPages, FOOTER_TEXT, browser);
});
if (browser) {
  await browser.close();
  browser = null;
}
console.log(`叠加层: 页码${numbersBuilt ? '新生成' : '缓存'} / 纸色${paperBuilt ? '新生成' : '缓存'} / 页脚${footerBuilt ? '新生成' : '缓存'}`);

const finalTmp = path.join(chunksDir, 'final.pdf');
console.log('合并分块并叠加纸色 / 页脚 / 页码 …');
run('qpdf', ['--empty', '--pages', ...pageArgs, '--',
  '--underlay', paperPath, '--',
  '--overlay', footerPath, '--',
  '--overlay', numbersPath, '--',
  finalTmp]);
const outlineCount = injectOutlines(pdfs, finalTmp, chunkPages);
fs.renameSync(finalTmp, out);
console.log(`书签: ${outlineCount} 条`);
fs.rmSync(finalTmp, { force: true });
const keepOverlay = new Set([numbersPath, paperPath, footerPath].map(p => path.basename(p)));
for (const f of fs.readdirSync(overlayDir)) {
  if (!keepOverlay.has(f)) fs.rmSync(path.join(overlayDir, f), { force: true });
}

const st = fs.statSync(out);
nextState.published = { hash: pipelineHash, pages: totalPages, bytes: st.size };
fs.writeFileSync(statePath, JSON.stringify(nextState, null, 2));

console.log(`PDF 完成: ${out}`);
console.log(`页数: ${totalPages}`);
console.log(`大小: ${(st.size / 1024 / 1024).toFixed(2)} MB（${st.size} 字节）`);
console.log(`分块: 复用 ${reused}，新打印 ${rendered}，耗时 ${((performance.now() - tStart) / 1000).toFixed(1)}s`);
