import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import anchor from 'markdown-it-anchor';
import { createKatexRenderer } from './katex.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BOOK_CSS = fs.readFileSync(path.join(__dirname, 'book.css'), 'utf8');

// ---------- CLI ----------
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`用法: node build.mjs [--no-cache]

生成 build/book.html（自包含版式，内联样式与图，公式用 KaTeX 渲染）。
  --no-cache  忽略 KaTeX 渲染缓存，强制重新渲染全部公式
缓存文件: build/.cache/katex.json`);
  process.exit(0);
}
for (const a of argv) {
  if (a !== '--no-cache') {
    console.error(`未知参数: ${a}（可用: --no-cache, --help）`);
    process.exit(1);
  }
}
const katexRenderer = createKatexRenderer({ cache: !argv.includes('--no-cache') });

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
  const html = katexRenderer.render(tokens[idx].content, false);
  return html ?? `<code class="math-err">${escapeHtml(tokens[idx].content)}</code>`;
};
md.renderer.rules.math_block = (tokens, idx) => {
  const html = katexRenderer.render(tokens[idx].content, true);
  return html ? `<div class="math-block">${html}</div>\n` : `<pre class="math-err">${escapeHtml(tokens[idx].content)}</pre>\n`;
};
function escapeHtml(s) {
  return s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

// ---------- 轻量容器语法：::: kind 标题 ... ::: ----------
function renderWithBoxes(src) {
  const lines = src.split('\n');
  const out = [];
  let buf = [];
  const flush = () => { if (buf.length) { out.push(md.render(buf.join('\n'))); buf = []; } };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const open = line.match(/^:::\s*([a-zA-Z][\w-]*)(?:\s+(.*))?$/);
    if (open && !/^:::\s*$/.test(line)) {
      flush();
      const kind = open[1].toLowerCase();
      const title = (open[2] || '').trim();
      let depth = 1;
      const inner = [];
      i++;
      while (i < lines.length) {
        const l = lines[i];
        if (/^:::\s*$/.test(l)) { depth--; if (depth === 0) { i++; break; } }
        else if (/^:::\s*[a-zA-Z][\w-]*/.test(l)) { depth++; }
        inner.push(l); i++;
      }
      if (kind === 'figure') {
        const id = title.split(/\s+/)[0];
        const figFile = path.join(ROOT, 'figures', `${id}.html`);
        if (fs.existsSync(figFile)) out.push(fs.readFileSync(figFile, 'utf8'));
        else {
          const svgFile = path.join(ROOT, 'figures', `${id}.svg`);
          if (fs.existsSync(svgFile)) out.push(`<figure class="diagram"><img src="figures/${id}.svg" alt="${escapeHtml(title)}"></figure>`);
          else { console.warn('缺图:', id); out.push(`<div class="box box-note">缺图：${escapeHtml(id)}</div>`); }
        }
        continue;
      }
      const innerHtml = renderWithBoxes(inner.join('\n'));
      const titleHtml = title ? `<div class="box-title">${md.renderInline(title)}</div>` : '';
      out.push(`<div class="box box-${kind}">${titleHtml}${innerHtml}</div>`);
    } else { buf.push(line); i++; }
  }
  flush();
  return out.join('\n');
}

// ---------- 合并 ----------
const parts = [];
const toc = [];
for (const f of files) {
  const raw = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const html = renderWithBoxes(raw);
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
${BOOK_CSS}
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
katexRenderer.save();
const ks = katexRenderer.stats();
console.log('HTML 已生成:', outHtml, `(${(htmlFinal.length/1024/1024).toFixed(1)} MB)`);
console.log('章节文件:', files.length, '个');
console.log('文件顺序:', files.slice(0, 5).join(', '), '…', files.slice(-3).join(', '));
if (ks.hits + ks.misses) console.log(`KaTeX 缓存: 命中 ${ks.hits}，新渲染 ${ks.misses}`);
