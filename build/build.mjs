import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import anchor from 'markdown-it-anchor';
import katex from 'katex';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ---------- 章目顺序 ----------
const files = fs.readdirSync(ROOT)
  .filter(f => f.endsWith('.md'))
  .filter(f => !/^(01-|02-|9)/.test(f))       // 排除设计文档、校验记录、归档
  .filter(f => f !== 'README.md')              // README 不放进书里
  .sort();                                     // 00 < 09 < 10… < 5x

// ---------- 数学公式插件 ----------
function mathPlugin(md) {
  md.inline.ruler.after('escape', 'math_inline', (state, silent) => {
    const start = state.pos;
    if (state.src[start] !== '$') return false;
    if (state.src[start + 1] === '$') return false;
    let pos = start + 1, found = -1;
    while (pos < state.posMax) {
      const c = state.src[pos];
      if (c === '\\') { pos += 2; continue; }
      if (c === '$') { found = pos; break; }
      pos++;
    }
    if (found < 0) return false;
    const content = state.src.slice(start + 1, found);
    if (!content.trim()) return false;
    if (!silent) {
      const t = state.push('math_inline', 'math', 0);
      t.content = content;
    }
    state.pos = found + 1;
    return true;
  });

  md.block.ruler.after('blockquote', 'math_block', (state, startLine, endLine, silent) => {
    const begin = state.bMarks[startLine] + state.tShift[startLine];
    if (state.src.slice(begin, begin + 2) !== '$$') return false;
    const closeIdx = state.src.indexOf('$$', begin + 2);
    if (closeIdx < 0) return false;
    const content = state.src.slice(begin + 2, closeIdx).trim();
    if (!content) return false;
    let line = startLine;
    while (line < endLine && state.eMarks[line] < closeIdx + 2) line++;
    if (line >= endLine) return false;
    if (silent) return true;
    const t = state.push('math_block', 'math', 0);
    t.block = true;
    t.content = content;
    t.map = [startLine, line + 1];
    state.line = line + 1;
    return true;
  }, { alt: ['paragraph'] });
}

const md = new MarkdownIt({ html: true, linkify: false, typographer: false })
  .use(mathPlugin)
  .use(anchor, { slugify: s => 'h-' + Buffer.from(s).toString('hex').slice(0, 16) });

md.renderer.rules.math_inline = (tokens, idx) => {
  try {
    return katex.renderToString(tokens[idx].content, { displayMode: false, throwOnError: false, strict: false, output: 'html' });
  } catch (e) { return `<code class="math-err">${escapeHtml(tokens[idx].content)}</code>`; }
};
md.renderer.rules.math_block = (tokens, idx) => {
  try {
    return `<div class="math-block">${katex.renderToString(tokens[idx].content, { displayMode: true, throwOnError: false, strict: false, output: 'html' })}</div>\n`;
  } catch (e) { return `<pre class="math-err">${escapeHtml(tokens[idx].content)}</pre>\n`; }
};
function escapeHtml(s) {
  return s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

// ---------- 合并 ----------
const parts = [];
const toc = [];
for (const f of files) {
  const raw = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const html = md.render(raw);
  // 抓取标题做目录
  for (const m of raw.matchAll(/^(#{1})\s+(.+)$/gm)) {
    const text = m[2].replace(/\$([^$]+)\$/g, (_, x) => x).replace(/`/g, '').trim();
    toc.push({ level: m[1].length, text });
  }
  parts.push(`<section class="doc" data-src="${f}">\n${html}\n</section>`);
}

// 目录页码：由 tools/toc_pages.py 根据上一遍 PDF 生成；没有就留空
let tocPages = {};
const tocPagesPath = path.join(__dirname, 'toc-pages.json');
if (fs.existsSync(tocPagesPath)) {
  try { tocPages = JSON.parse(fs.readFileSync(tocPagesPath, 'utf8')); } catch (e) { console.warn('目录页码读取失败:', e.message); }
}
fs.writeFileSync(path.join(__dirname, 'toc.json'), JSON.stringify(toc, null, 2), 'utf8');
const tocHtml = toc.map(t => {
  const pg = tocPages[t.text];
  const kind = /^第.+篇/.test(t.text) ? 'part' : /^附录/.test(t.text) ? 'app' : /^导论$/.test(t.text) ? 'front' : 'chap';
  const id = 'h-' + Buffer.from(t.text).toString('hex').slice(0, 16);
  const label = `<span class="tt">${escapeHtml(t.text)}</span><span class="dots"></span>${pg ? `<span class="pg">${pg}</span>` : ''}`;
  return `<li class="lvl${t.level} ${kind}"><a class="tl" href="#${id}">${label}</a></li>`;
}).join('\n');

// ---------- 拼装 ----------
const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>圆锥曲线教程</title>
<link rel="stylesheet" href="${toFileUrl(path.join(__dirname, 'node_modules/katex/dist/katex.min.css'))}">
<style>
  :root { --ink:#1a1a1a; --dim:#555; --line:#d8d8d8; }
  @page { size: A4; margin: 11mm 11mm 13mm; }
  html { -webkit-print-color-adjust: exact; }
  body {
    font-family: "Noto Sans CJK SC","Source Han Sans SC","WenQuanYi Zen Hei","Microsoft YaHei",system-ui,sans-serif;
    color: var(--ink); font-size: 7.55pt; line-height: 1.31; margin: 0;
  }
  section.doc { page-break-before: auto; }
  h1 { font-size: 12.5pt; line-height: 1.2; margin: 4mm 0 2.8mm; padding-bottom: 1.6mm; border-bottom: 1.6px solid var(--ink); page-break-after: avoid; }
  section.doc:first-of-type h1 { margin-top: 0; }
  h2 { font-size: 9.6pt; line-height: 1.26; margin: 3.2mm 0 1.3mm; page-break-after: avoid; }
  h3 { font-size: 8.7pt; line-height: 1.24; margin: 2.4mm 0 0.9mm; page-break-after: avoid; }
  p { margin: 0 0 0.95mm; }
  blockquote { margin: 1.5mm 0; padding: 0.6mm 0 0.6mm 2.6mm; border-left: 2.4px solid var(--line); color: var(--dim); }
  blockquote p:last-child { margin-bottom: 0; }
  ul, ol { margin: 1.2mm 0; padding-left: 6mm; }
  li { margin: 0.3mm 0; }
  table { border-collapse: collapse; width: 100%; margin: 1.2mm 0; font-size: 7.0pt; line-height: 1.26; page-break-inside: avoid; }
  th, td { border: 1px solid var(--line); padding: 0.7mm 1.2mm; text-align: left; vertical-align: top; }
  th { background: #f4f4f4; font-weight: 600; }
  img { max-width: 100%; max-height: 60mm; display: block; margin: 2mm auto; }
  hr { border: 0; border-top: 1px solid var(--line); margin: 2.2mm 0; }
  code { font-family: ui-monospace,"DejaVu Sans Mono",monospace; font-size: 7.6pt; background: #f4f4f4; padding: 0.2mm 0.9mm; border-radius: 2px; }
  pre { background: #f6f6f6; padding: 2mm; overflow-x: auto; page-break-inside: avoid; font-size: 7.6pt; }
  pre code { background: none; padding: 0; }
  .math-block { margin: 1.1mm 0; text-align: center; page-break-inside: avoid; }
  .math-err { color: #b00; }
  .toc { page-break-after: always; }
  .toc h1 { border: none; }
  .toc ul { list-style: none; padding: 0; margin: 0; font-size: 9pt; line-height: 1.6; }
  .toc li { padding: 0; display: flex; align-items: baseline; }
  .toc li a.tl { display: flex; flex: 1 1 auto; align-items: baseline; color: inherit; text-decoration: none; }
  .toc li .tt { flex: 0 1 auto; }
  .toc li .dots { flex: 1 1 auto; border-bottom: 1px dotted #c8c8c8; margin: 0 1.2mm 1.1mm; min-width: 4mm; }
  .toc li .pg { flex: 0 0 auto; color: var(--dim); font-variant-numeric: tabular-nums; }
  .toc li.part { font-weight: 700; font-size: 9.6pt; margin-top: 2.2mm; }
  .toc li.front { font-weight: 700; font-size: 9.6pt; }
  .toc li.chap .tt, .toc li.app .tt { padding-left: 5mm; }
  .katex { font-size: 1.0em; }
  .katex-display { margin: 0.8mm 0; }
</style>
</head>
<body>
<div class="toc">
<h1>圆锥曲线教程 · 目录</h1>
<ul>
${tocHtml}
</ul>
</div>
${parts.join('\n')}
</body>
</html>`;

function toFileUrl(p) { return 'file://' + p.split(path.sep).map(encodeURIComponent).join('/'); }

// 把 figures/*.svg 内联为 data URI，避免 file:// 子资源被拦
let htmlFinal = html.replace(/src="(figures\/[^"]+\.svg)"/g, (m, rel) => {
  const abs = path.join(ROOT, decodeURIComponent(rel));
  if (!fs.existsSync(abs)) { console.warn('缺图:', rel); return m; }
  const b64 = fs.readFileSync(abs).toString('base64');
  return `src="data:image/svg+xml;base64,${b64}"`;
});
const inlined = (htmlFinal.match(/data:image\/svg\+xml/g) || []).length;
console.log('内联图片:', inlined, '张');

const outHtml = path.join(__dirname, 'book.html');
fs.writeFileSync(outHtml, htmlFinal, 'utf8');
console.log('HTML 已生成:', outHtml, `(${(htmlFinal.length/1024/1024).toFixed(1)} MB)`);
console.log('章节文件:', files.length, '个');
console.log('文件顺序:', files.slice(0, 5).join(', '), '…', files.slice(-3).join(', '));
