import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import katex from 'katex';
import puppeteer from 'puppeteer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SAMPLE_DIR = path.join(ROOT, '样例');
const SRC = path.join(SAMPLE_DIR, '样章-第5章-中点与方向方法.md');
const OUT_HTML = path.join(SAMPLE_DIR, '样章-第5章-中点与方向方法.html');
const OUT_PDF = path.join(SAMPLE_DIR, '样章-第5章-中点与方向方法.pdf');

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`${cmd} 失败 (${r.status})\n${r.stderr || r.stdout}`);
  }
  return r.stdout;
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

// ---------- 数学公式插件（与 build.mjs 一致） ----------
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

const md = new MarkdownIt({ html: true, linkify: false, typographer: false }).use(mathPlugin);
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

// ---------- 轻量容器语法：::: kind 标题 ... ::: ----------
function renderWithBoxes(src) {
  const lines = src.split('\n');
  const out = [];
  let buf = [];
  const flush = () => {
    if (buf.length) {
      out.push(md.render(buf.join('\n')));
      buf = [];
    }
  };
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
        if (/^:::\s*$/.test(l)) {
          depth--;
          if (depth === 0) { i++; break; }
        } else if (/^:::\s*[a-zA-Z][\w-]*/.test(l)) {
          depth++;
        }
        inner.push(l);
        i++;
      }
      if (kind === 'figure') {
        const id = title.split(/\s+/)[0];
        const figFile = path.join(SAMPLE_DIR, 'figures', `${id}.html`);
        if (fs.existsSync(figFile)) out.push(fs.readFileSync(figFile, 'utf8'));
        else { console.warn('缺图:', figFile); out.push(`<div class="box box-note">缺图：${id}</div>`); }
        continue;
      }
      const innerHtml = renderWithBoxes(inner.join('\n'));
      const titleHtml = title ? `<div class="box-title">${md.renderInline(title)}</div>` : '';
      out.push(`<div class="box box-${kind}">${titleHtml}${innerHtml}</div>`);
    } else {
      buf.push(line);
      i++;
    }
  }
  flush();
  return out.join('\n');
}

const raw = fs.readFileSync(SRC, 'utf8');
const bodyHtml = renderWithBoxes(raw);

const cover = `
<div class="cover">
  <div class="cover-topline"><span>圆锥曲线教程 · 版式样章</span><span>MAGAZINE / FOREST INK</span></div>
  <div class="cover-kicker">SAMPLE CHAPTER · 5</div>
  <h1 class="cover-title">版式样章</h1>
  <div class="cover-sub">第二篇 方法库　/　5 中点与方向方法</div>
  <p class="cover-lead">本样章展示第 5 章的实际排版。全书按同一套规则排布：整页纸色铺底，单强调色标记结构，三线表承载速查，衬线正文配无衬线表格与等宽标签。</p>

  <div class="cover-grid">
    <div class="cover-card">
      <div class="cover-card-title">设计规则（来自 dsh-guizang-design）</div>
      <ul>
        <li><b>单强调色</b>：森林墨 <span class="mono">#2e6b4f</span> + 纸色 <span class="mono">#f5f1e8</span>；整页铺纸色，不用纯白纯黑、灰底块与多色标签。</li>
        <li><b>字体三级</b>：衬线标题与正文；无衬线表格与说明；等宽字体做标签、编号、图注。</li>
        <li><b>中文排版</b>：正文两端对齐、避头尾、行高 1.78；中文不用伪斜体，不首行缩进。</li>
        <li><b>少线少框</b>：结论用强调色左线，上下留白；证明只留一条细线；例题用上下墨线夹住；章节定位用上下细线。</li>
        <li><b>三线表</b>：方法地图、结论通览、速查表统一去掉竖线与斑马底色。</li>
      </ul>
    </div>
    <div class="cover-card">
      <div class="cover-card-title">版式组件</div>
      <div class="legend-grid">
        <div class="legend-item lg-conclusion"><span class="mono">结论</span><span>强调色左线，上下留白</span></div>
        <div class="legend-item lg-proof"><span class="mono">证明</span><span>左侧细线，无底色</span></div>
        <div class="legend-item lg-example"><span class="mono">一式拆解</span><span>上下墨线夹住</span></div>
        <div class="legend-item lg-check"><span class="mono">一眼洞穿</span><span>上下细线自检</span></div>
        <div class="legend-item lg-tips"><span class="mono">Tips</span><span>上下细线 + 强调色左线</span></div>
        <div class="legend-item lg-map"><span class="mono">通览 / 地图</span><span>三线表 + 等宽表头</span></div>
      </div>
      <p class="cover-note">颜色只作功能锚点，不靠底色区分框型；正文黑白打印仍可读。</p>
    </div>
  </div>

  <div class="cover-foot">
    <div><b>样章</b>　样例/样章-第5章-中点与方向方法.pdf　·　源文件同名 .md</div>
    <div><b>插图</b>　tools/figures/engine.mjs　·　内联 SVG + KaTeX 标签（图 5-1 至 5-3）</div>
    <div><b>排布提案</b>　知识库/13-v7全篇排布方案.md　·　插图系统 知识库/14-插图系统方案.md</div>
    <div class="cover-credit">设计系统参考：<a href="https://github.com/op7418/dsh-guizang-design">op7418/dsh-guizang-design</a> v0.1.4（AGPL-3.0），本文件仅借鉴其版式规则与主题色，未复制插件代码。</div>
  </div>
</div>
`;

const css = `
:root {
  /* 来自 guizang-design · Magazine · forest-ink */
  --paper:#f5f1e8; --paper-2:#ece7da; --ink:#1a2e1f; --muted:#5d665d;
  --accent:#2e6b4f; --accent-soft:#d4dfd2; --text-body:#3d4d3e; --text-secondary:#515f51;
  --line-strong:#8b9386; --line:#c0c2b7; --line-subtle:#d8d7cd;
  --font-serif:"Noto Serif CJK SC","Source Han Serif SC","Songti SC",Georgia,serif;
  --font-sans:"Noto Sans CJK SC","Source Han Sans SC","Microsoft YaHei",sans-serif;
  --font-mono:"DejaVu Sans Mono","Noto Sans Mono",ui-monospace,monospace;
}
@page { size: A4; margin: 16mm 18mm 18mm; }
html { background: var(--paper); -webkit-print-color-adjust: exact; }
body {
  font-family: var(--font-serif);
  color: var(--text-body); font-size: 9.2pt; line-height: 1.78;
  margin: 0; padding: 0; letter-spacing: 0;
  line-break: strict; text-spacing-trim: normal; hanging-punctuation: allow-end;
  background: var(--paper);
}
p { margin: 0 0 1.7mm; text-align: justify; text-justify: inter-ideograph; widows: 2; orphans: 2; }
strong, b { color: var(--ink); font-weight: 700; }
a { color: var(--accent); }
.mono { font-family: var(--font-mono); font-size: .92em; letter-spacing: .01em; }
ul, ol { margin: 1.4mm 0 1.9mm; padding-left: 5.8mm; }
li { margin: .65mm 0; }
li::marker { color: var(--muted); }
hr { border: 0; border-top: 1px solid var(--line-subtle); margin: 4mm 0; }
code { font-family: var(--font-mono); font-size: .9em; background: transparent; border-bottom: 1px dotted var(--line-strong); padding: 0 .2mm; }

/* ---------- 封面 ---------- */
.cover { page-break-after: always; padding-top: 10mm; }
.cover-topline { display: flex; justify-content: space-between; align-items: baseline; font-family: var(--font-mono); font-size: 7.4pt; letter-spacing: .16em; color: var(--muted); padding-bottom: 2mm; border-bottom: 1px solid var(--ink); }
.cover-kicker { margin-top: 26mm; font-family: var(--font-mono); font-size: 8pt; letter-spacing: .22em; color: var(--accent); }
.cover-title { font-family: var(--font-serif); font-size: 40pt; font-weight: 500; letter-spacing: .06em; color: var(--ink); margin: 4mm 0 2mm; border: none; padding: 0; }
.cover-sub { font-family: var(--font-sans); font-size: 13pt; color: var(--accent); font-weight: 500; letter-spacing: .04em; }
.cover-lead { margin-top: 8mm; max-width: 148mm; font-size: 10.2pt; line-height: 1.85; color: var(--text-secondary); }
.cover-grid { display: grid; grid-template-columns: 1.15fr 1fr; gap: 5mm; margin-top: 10mm; }
.cover-card { background: transparent; border-top: 1px solid var(--ink); border-bottom: 1px solid var(--line-strong); padding: 3.2mm 0 3.4mm; }
.cover-card-title { font-family: var(--font-sans); font-size: 8.6pt; font-weight: 700; color: var(--accent); letter-spacing: .04em; margin-bottom: 2.5mm; }
.cover-card ul { margin: 0; padding-left: 4.2mm; }
.cover-card li { font-size: 8.5pt; line-height: 1.65; margin: 1.5mm 0; }
.legend-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2mm; margin-bottom: 3mm; }
.legend-item { font-family: var(--font-sans); font-size: 7.4pt; line-height: 1.35; padding: 1.4mm 0; background: transparent; border: none; display: flex; flex-direction: column; gap: .8mm; color: var(--muted); }
.legend-item .mono { color: var(--ink); font-weight: 700; }
.lg-conclusion { border: none; border-left: 2px solid var(--accent); padding-left: 2mm; }
.lg-proof { border: none; border-left: 1px solid var(--line-strong); padding-left: 2mm; }
.lg-example { border: none; border-top: 2px solid var(--ink); border-bottom: 1px solid var(--ink); }
.lg-check { border: none; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.lg-tips { border: none; border-top: 1px solid var(--line-subtle); border-bottom: 1px solid var(--line-subtle); border-left: 2px solid var(--accent); padding-left: 2mm; }
.lg-map { border: none; border-top: 1px solid var(--ink); border-bottom: 1px solid var(--line-strong); }
.cover-note { font-family: var(--font-sans); font-size: 7.8pt; color: var(--muted); line-height: 1.6; margin: 0; text-align: left; }
.cover-foot { margin-top: 13mm; padding-top: 3mm; border-top: 1px solid var(--line-strong); font-family: var(--font-sans); font-size: 8pt; color: var(--muted); line-height: 1.85; }
.cover-foot b { font-family: var(--font-mono); font-size: .92em; font-weight: 600; color: var(--ink); }
.cover-credit { margin-top: 2mm; font-size: 7.4pt; color: var(--muted); }

/* ---------- 章标题 ---------- */
.chapter-kicker { text-align: center; font-family: var(--font-mono); font-size: 7.8pt; letter-spacing: .24em; color: var(--accent); margin: 2mm 0 2.5mm; }
h1 { font-family: var(--font-serif); font-size: 22pt; font-weight: 500; letter-spacing: .04em; line-height: 1.3; margin: 0 0 2mm; text-align: center; color: var(--ink); page-break-after: avoid; }
.chapter-sub { text-align: center; font-family: var(--font-sans); font-size: 8.2pt; color: var(--muted); margin: 0 0 4mm; letter-spacing: .02em; }
.chapter-sub::after { content: ""; display: block; width: 26mm; height: 1px; background: var(--line-strong); margin: 3.2mm auto 0; }
h2 { font-family: var(--font-serif); font-size: 13.2pt; font-weight: 600; line-height: 1.4; color: var(--ink); margin: 6.5mm 0 2.6mm; padding: 0 0 1.4mm; border-bottom: 1px solid var(--line-strong); letter-spacing: .02em; page-break-after: avoid; }
h3 { font-family: var(--font-serif); font-size: 10.2pt; font-weight: 600; color: var(--text-secondary); margin: 3.4mm 0 1.4mm; page-break-after: avoid; }
h3::before { content: ""; display: inline-block; width: 1.5mm; height: 1.5mm; background: var(--accent); margin-right: 1.6mm; vertical-align: .2mm; }

.mid { display: inline-block; font-family: var(--font-mono); font-size: 7.2pt; font-weight: 600; color: var(--accent); border: 1px solid var(--accent); border-radius: 0; padding: .1mm 1.5mm; vertical-align: .35mm; margin-left: 1.6mm; letter-spacing: .06em; }
.diff { display: inline-block; font-family: var(--font-mono); font-size: 7.2pt; font-weight: 600; border: 1px solid var(--line-strong); padding: .1mm 1.5mm; vertical-align: .3mm; margin-left: 1.4mm; letter-spacing: .03em; color: var(--muted); }
.diff-mid { border-color: var(--accent); color: var(--accent); }

/* ---------- 表格：杂志三线表 ---------- */
table { border-collapse: collapse; width: 100%; margin: 1.6mm 0 2.2mm; font-family: var(--font-sans); font-size: 8.2pt; line-height: 1.55; }
th, td { border: none; border-bottom: 1px solid var(--line-subtle); padding: 1mm 1.5mm; text-align: left; vertical-align: top; }
thead th, tr:first-child th { border-top: 1px solid var(--ink); border-bottom: 1px solid var(--line-strong); font-weight: 600; color: var(--ink); }
tbody tr:last-child td, tr:last-child td { border-bottom: 1px solid var(--line-strong); }
table strong { font-weight: 600; }

/* ---------- 盒子：单一强调色，靠线与留白区分 ---------- */
.box { margin: 3.2mm 0; padding: 0; page-break-inside: auto; }
.box p:last-child, .box ul:last-child, .box ol:last-child, .box table:last-child { margin-bottom: 0; }
.box-title { font-family: var(--font-mono); font-weight: 600; font-size: 7.8pt; letter-spacing: .09em; margin-bottom: 1.4mm; display: flex; align-items: center; gap: 1.5mm; color: var(--accent); page-break-after: avoid; }
.box-title::before { content: ""; width: 1.4mm; height: 1.4mm; background: var(--accent); flex: none; }

.box-lead { border-top: 1px solid var(--ink); border-bottom: 1px solid var(--line-strong); padding: 2.4mm 0; page-break-inside: avoid; }
.box-lead .box-title { color: var(--accent); }
.box-method { border-top: 1px solid var(--line-strong); border-bottom: 1px solid var(--line-subtle); padding: 2.2mm 0 2mm; page-break-inside: avoid; }
.box-method .box-title { color: var(--accent); }
.box-conclusion { border-left: 2px solid var(--accent); padding: 2.2mm 0 2.2mm 3.2mm; page-break-inside: avoid; }
.box-conclusion .box-title { color: var(--accent); font-size: 8.2pt; }
.box-conclusion .math-block { margin: 1.2mm 0; }
.box-proof { border-left: 1px solid var(--line-strong); padding: 1.2mm 0 1.2mm 3.4mm; margin: 2.6mm 0; color: var(--text-body); font-size: 8.9pt; page-break-inside: auto; }
.box-proof .box-title { color: var(--muted); font-size: 7.4pt; }
.box-proof .box-title::before { background: var(--muted); width: 1mm; height: 1mm; }
.box-example { border-top: 2px solid var(--ink); border-bottom: 1px solid var(--ink); padding: 2.6mm 0 1.8mm; margin: 3.4mm 0; page-break-inside: auto; }
.box-example .box-title { color: var(--ink); font-size: 8.2pt; }
.box-example .box-title::before { background: var(--accent); }
.box-example > p, .box-example > .math-block, .box-example > ul, .box-example > ol { padding-left: 0; }
.box-check { border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); padding: 2mm 0 1.6mm; margin: 3mm 0; page-break-inside: avoid; }
.box-check .box-title { color: var(--accent); }
.box-tips { border-top: 1px solid var(--line-subtle); border-bottom: 1px solid var(--line-subtle); border-left: 2px solid var(--accent); padding: 2mm 0 1.8mm 3mm; margin: 3mm 0; font-size: 8.8pt; page-break-inside: avoid; }
.box-tips .box-title { color: var(--accent); }
.box-answer { border-left: 1px solid var(--line-strong); padding: 1.8mm 0 1.8mm 3mm; margin: 3mm 0; font-size: 8.7pt; page-break-inside: auto; }
.box-answer .box-title { color: var(--muted); }
.box-answer .box-title::before { background: var(--muted); }
.box-map, .box-overview { border-top: 1px solid var(--ink); border-bottom: 1px solid var(--line-strong); padding: 2mm 0 1.4mm; margin: 3mm 0; page-break-inside: avoid; }
.box-map .box-title, .box-overview .box-title { padding: 0 0 0 0; margin-bottom: 1.4mm; }
.box-map > table, .box-overview > table { margin: 0; width: 100%; }
.box-overview > table { font-size: 7.8pt; }
.box-overview th:nth-child(1), .box-overview td:nth-child(1) { width: 9%; }
.box-overview th:nth-child(2), .box-overview td:nth-child(2) { width: 42%; }
.box-overview th:nth-child(3), .box-overview td:nth-child(3) { width: 29%; }
.box-overview th:nth-child(4), .box-overview td:nth-child(4) { width: 20%; }
.box-summary { border-top: 1px solid var(--ink); border-bottom: 1px solid var(--line-strong); padding: 2mm 0 1.4mm; margin: 3mm 0; page-break-inside: avoid; }
.box-summary > table { margin: 0; width: 100%; }

/* ---------- 插图：内联 SVG + KaTeX 标签 ---------- */
.diagram { margin: 3.8mm auto 4.2mm; page-break-inside: avoid; max-width: 84%; }
#dandelin, #polar-line, #fig-two-tangents, #fig-butterfly, #fold-ellipse, #focal-incircle,
#fig-hyperbola-uv, #fig-monge, #fig5-3-existence-hyperbola { max-width: 72%; }
#fig-method-loop, #harmonic-division, #sigma-axis { max-width: 96%; }
.fig-stage { position: relative; width: 100%; }
.fig-svg { display: block; width: 100%; height: auto; overflow: visible; }
.fig-axis { fill: none; stroke: var(--line-strong); stroke-width: .8; stroke-dasharray: 2 4; }
.fig-curve { fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.fig-line { fill: none; stroke: var(--ink); stroke-width: 1.2; }
.fig-line-soft { fill: none; stroke: var(--ink); stroke-width: 1; opacity: .38; }
.fig-chord { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; }
.fig-aux { fill: none; stroke: var(--line-strong); stroke-width: 1; stroke-dasharray: 5 5; }
.fig-aux-accent { fill: none; stroke: var(--accent); stroke-width: 1.1; stroke-dasharray: 5 4; }
.fig-dot { fill: var(--ink); }
.fig-dot-accent { fill: var(--accent); }
.fig-band { fill: url(#fig-hatch); stroke: none; }
.fig-label { position: absolute; transform: translate(-50%, -50%); font-size: 9pt; color: var(--ink); white-space: nowrap; line-height: 1; z-index: 1; }
.fig-label .katex { font-size: 1em; }
.fig-plain { font-family: var(--font-sans); font-size: 8pt; color: var(--text-secondary); }
.fig-note { font-family: var(--font-sans); font-size: 7.6pt; color: var(--text-secondary); }
.fig-ax { font-family: var(--font-mono); font-size: 8pt; color: var(--ink); }
.fig-center { transform: translate(-50%, -50%); }
.fig-start { transform: translate(0, -50%); }
.fig-end { transform: translate(-100%, -50%); }
.diagram figcaption { font-family: var(--font-serif); font-size: 8.4pt; color: var(--muted); margin-top: 1.5mm; line-height: 1.6; text-align: left; }

/* ---------- 公式 ---------- */
.math-block { margin: 1.5mm 0; text-align: center; page-break-inside: avoid; }
.math-err { color: #9b2c2c; }
.katex { font-size: 1.02em; }
.katex-display { margin: .9mm 0; }
`;

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>圆锥曲线教程 · 版式样章（5 中点与方向方法）</title>
<link rel="stylesheet" href="file://${path.join(__dirname, 'node_modules/katex/dist/katex.min.css').split(path.sep).map(encodeURIComponent).join('/')}">
<style>${css}</style>
</head>
<body>
${cover}
<section class="doc">
${bodyHtml}
</section>
</body>
</html>`;

fs.writeFileSync(OUT_HTML, html, 'utf8');
console.log('HTML 已生成:', OUT_HTML, `(${(html.length / 1024).toFixed(1)} KB)`);

const browser = await puppeteer.launch({
  timeout: 180000,
  protocolTimeout: 900000,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files', '--disable-gpu', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 1600 });
await page.goto('file://' + OUT_HTML.split(path.sep).join('/'), { waitUntil: 'networkidle0', timeout: 180000 });
await page.evaluate(async () => { if (document.fonts && document.fonts.ready) await document.fonts.ready; });
await new Promise(r => setTimeout(r, 800));
await page.pdf({
  path: OUT_PDF,
  timeout: 900000,
  format: 'A4',
  printBackground: true,
  outline: true,
  displayHeaderFooter: false,
});
await browser.close();

const totalPages = Number(run('qpdf', ['--show-npages', OUT_PDF]).trim());
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sample-numbers-'));
try {
  const psPath = path.join(tmpDir, 'numbers.ps');
  const numsPath = path.join(tmpDir, 'numbers.pdf');
  const mergedPath = path.join(tmpDir, 'merged.pdf');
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
  const bgPsPath = path.join(tmpDir, 'paper.ps');
  const bgPath = path.join(tmpDir, 'paper.pdf');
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
  const footerPath = path.join(tmpDir, 'footer.pdf');
  await makeFooterPdf(footerPath, totalPages, '圆锥曲线教程 · 版式样章　/　5 中点与方向方法');
  const underPath = path.join(tmpDir, 'under.pdf');
  const footPath = path.join(tmpDir, 'foot.pdf');
  run('qpdf', [OUT_PDF, '--underlay', bgPath, '--', underPath]);
  run('qpdf', [underPath, '--overlay', footerPath, '--', footPath]);
  run('qpdf', [footPath, '--overlay', numsPath, '--', mergedPath]);
  fs.copyFileSync(mergedPath, OUT_PDF);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

const st = fs.statSync(OUT_PDF);
console.log('PDF 完成:', OUT_PDF, `(${(st.size / 1024).toFixed(0)} KB，${totalPages} 页)`);
