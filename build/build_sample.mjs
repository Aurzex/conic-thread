import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import MarkdownIt from 'markdown-it';
import { launchBrowser } from './browser.mjs';
import { createKatexRenderer } from './katex.mjs';
import { THEME_IDS, STYLES, resolveTheme, listThemes } from './sample-themes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SAMPLE_DIR = path.join(ROOT, '样例');
const SRC = path.join(SAMPLE_DIR, '样章-第5章-中点与方向方法.md');
const BASE_NAME = '样章-第5章-中点与方向方法';

// ---------- CLI：主题选择 ----------
// node build_sample.mjs                     → 默认 forest-ink（当前样章）
// node build_sample.mjs --theme ikb         → 任选其一；支持逗号多选
// node build_sample.mjs --theme 森林墨      → 也可用中文名 / 英文名
// node build_sample.mjs --all               → 构建全部六种主题
// node build_sample.mjs --list              → 列出可选主题
const HELP = `用法: node build_sample.mjs [选项]

选择并生成版式样章（共 6 套主题）：
  --theme <主题名>[,<主题名>…]   任选主题：id / 中文名 / 英文名
                                  例：--theme ikb,森林墨
  --all                          构建全部 6 套主题
  --list                         列出可选主题
  --jobs <N>                     并行构建主题数（默认 1；本机 3.7 GB 内存下 >1 易触发换页）
  --no-cache                     忽略 KaTeX 渲染缓存
  --help, -h                     显示本帮助

不带参数时默认构建当前样章主题 forest-ink（森林墨）。`;

const argv = process.argv.slice(2);
const themeQueries = [];
let jobs = 1;
let noCache = false;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--theme') {
    const v = argv[i + 1];
    if (!v || v.startsWith('--')) {
      console.error('用法: --theme <主题名>');
      process.exit(1);
    }
    themeQueries.push(...v.split(',').map(s => s.trim()).filter(Boolean));
    i++;
  } else if (a === '--jobs') {
    const v = argv[i + 1];
    const n = Number(v);
    if (!v || v.startsWith('--') || !Number.isInteger(n) || n < 1) {
      console.error('用法: --jobs <正整数>');
      process.exit(1);
    }
    jobs = n;
    i++;
  } else if (a === '--no-cache') {
    noCache = true;
  } else if (a === '--help' || a === '-h') {
    console.log(HELP);
    process.exit(0);
  } else if (a !== '--all' && a !== '--list') {
    console.error(`未知参数: ${a}（可用: --theme <主题名>, --all, --list, --jobs <N>, --no-cache, --help）`);
    process.exit(1);
  }
}

if (argv.includes('--list')) {
  console.log('可选主题（--theme <id | 中文名 | 英文名>）：');
  for (const t of listThemes()) {
    const current = t.id === 'forest-ink' ? '  ← 当前样章' : '';
    console.log(`  ${t.id.padEnd(14)} ${t.styleLabel} · ${t.name}   accent ${t.accent} / paper ${t.paper}${current}`);
  }
  process.exit(0);
}

const themeQueriesFinal = argv.includes('--all')
  ? THEME_IDS
  : themeQueries.length ? themeQueries : ['forest-ink'];

const variants = [];
for (const q of themeQueriesFinal) {
  let t;
  try { t = resolveTheme(q); } catch (e) { console.error(e.message); process.exit(1); }
  if (!variants.some(v => v.id === t.id)) variants.push(t);
}

const katexRenderer = createKatexRenderer({ cache: !noCache });

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`${cmd} 失败 (${r.status})\n${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16));
}
const psRgb = hex => hexToRgb(hex).map(v => (v / 255).toFixed(4)).join(' ');
const themeCss = tokens => Object.entries(tokens).map(([k, v]) => `--${k}:${v};`).join(' ');
function withRgb(tokens) {
  const out = { ...tokens };
  if (out.ink) out['ink-rgb'] = hexToRgb(out.ink).join(',');
  if (out['accent-on-text']) out['accent-on-text-rgb'] = hexToRgb(out['accent-on-text']).join(',');
  if (out.paper) out['paper-rgb'] = hexToRgb(out.paper).join(',');
  return out;
}

async function makeFooterPdf(pdfPath, totalPages, text, color, browser) {
  const ownBrowser = browser ? null : await launchBrowser();
  const b = browser || ownBrowser;
  const page = await b.newPage();
  try {
    const pages = Array.from({ length: totalPages }, () => '<div class="pg"></div>').join('');
    const css = `@page { size: A4; margin: 0; } html, body { margin: 0; padding: 0; }
.pg { width: 210mm; height: 296mm; page-break-after: always; }
.pg:last-child { page-break-after: auto; }
body::before { content: ${JSON.stringify(text)}; position: fixed; left: 18mm; bottom: 5mm;
  font-family: "Noto Sans CJK SC", "Inter", sans-serif; font-size: 7pt; letter-spacing: .04em; color: ${color}; }`;
    await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${pages}</body></html>`);
    await page.evaluate(async () => { if (document.fonts && document.fonts.ready) await document.fonts.ready; });
    await page.pdf({ path: pdfPath, format: 'A4', printBackground: false, timeout: 900000 });
  } finally {
    await page.close();
    if (ownBrowser) await ownBrowser.close();
  }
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

// 瑞士风：把 h2/h3 的节号拆成独立 span，做「浅灰大号节号与标题同行」。
function decorateSwissHeadings(html) {
  return html.replace(/<h([23])>(\d+(?:\.\d+)+)\s+([\s\S]*?)<\/h\1>/g,
    (m, lvl, num, rest) => `<h${lvl}><span class="sec-num">${num}</span><span class="sec-title">${rest}</span></h${lvl}>`);
}

const raw = fs.readFileSync(SRC, 'utf8');
const bodyCache = {};
function getBody(style) {
  if (!bodyCache[style]) {
    const html = renderWithBoxes(raw);
    bodyCache[style] = style === 'swiss' ? decorateSwissHeadings(html) : html;
  }
  return bodyCache[style];
}

// ---------- 封面 ----------
const FOOT_COMMON = outBase => `
  <div class="cover-foot">
    <div><b>样章</b>　样例/${outBase}.pdf　·　源文件 样章-第5章-中点与方向方法.md</div>
    <div><b>插图</b>　tools/figures/engine.mjs　·　内联 SVG + KaTeX 标签（图 5-1 至 5-3）</div>
    <div><b>排布提案</b>　知识库/13-v7全篇排布方案.md　·　插图系统 知识库/14-插图系统方案.md</div>
    <div class="cover-credit">设计系统参考：<a href="https://github.com/op7418/dsh-guizang-design">op7418/dsh-guizang-design</a> v0.1.4（AGPL-3.0），本文件仅借鉴其版式规则与主题色，未复制插件代码。</div>
  </div>
</div>
`;

function magazineCover(theme, outBase) {
  const t = theme.tokens;
  return `
<div class="cover">
  <div class="cover-topline"><span>圆锥曲线教程 · 版式样章</span><span>MAGAZINE / ${theme.en}</span></div>
  <div class="cover-kicker">SAMPLE CHAPTER · 5</div>
  <h1 class="cover-title">版式样章</h1>
  <div class="cover-sub">第二篇 方法库　/　5 中点与方向方法</div>
  <p class="cover-lead">本样章展示第 5 章的实际排版。全书按同一套规则排布：整页纸色铺底，单强调色标记结构，三线表承载速查，衬线正文配无衬线表格与等宽标签。</p>

  <div class="cover-grid">
    <div class="cover-card">
      <div class="cover-card-title">设计规则（来自 dsh-guizang-design）</div>
      <ul>
        <li><b>单强调色</b>：${theme.accentName} <span class="mono">${t.accent}</span> + 纸色 <span class="mono">${t.paper}</span>；整页铺纸色，不用纯白纯黑、灰底块与多色标签。</li>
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
${FOOT_COMMON(outBase)}`;
}

function swissCover(theme, outBase) {
  const t = theme.tokens;
  return `
<div class="cover">
  <div class="cover-topline"><span>圆锥曲线教程 · 版式样章</span><span>SWISS / ${theme.en}</span></div>
  <div class="cover-kicker">SAMPLE CHAPTER · 05</div>
  <h1 class="cover-title">版式样章</h1>
  <div class="cover-sub">第二篇 方法库　/　5 中点与方向方法</div>
  <p class="cover-lead">本样章展示第 5 章在瑞士风下的排版：左对齐的单栏正文、极细无衬线标题、灰色卡片与强调色块；直角、零阴影，一切结构由底色与字号建立。</p>

  <div class="cover-grid">
    <div class="cover-card">
      <div class="cover-card-title">设计规则（来自 dsh-guizang-design）</div>
      <ul>
        <li><b>单强调色</b>：${theme.accentName} <span class="mono">${t.accent}</span> + 纸色 <span class="mono">${t.paper}</span>；纸色与灰阶固定，只换锚点色。</li>
        <li><b>字体</b>：无衬线极细体做标题（Inter / Noto Sans SC），常规体做正文，等宽字体（JetBrains Mono）做标签与编号。</li>
        <li><b>卡片语言</b>：一律用底色区分组件，直角、无描边、无阴影；全书不画竖线。</li>
        <li><b>表格</b>：墨色表头 + 极浅隔行底色，无竖线、无行间描边。</li>
        <li><b>章节</b>：每节以 2px 墨线起节；大号浅灰节号与标题同行，标题字重 200–300。</li>
      </ul>
    </div>
    <div class="cover-card">
      <div class="cover-card-title">版式组件</div>
      <div class="legend-grid">
        <div class="legend-item lg-conclusion"><span class="mono">结论</span><span>浅强调色底卡片</span></div>
        <div class="legend-item lg-proof"><span class="mono">证明</span><span>上下发丝线，无底色</span></div>
        <div class="legend-item lg-example"><span class="mono">一式拆解</span><span>灰底卡片 + 墨色标签条</span></div>
        <div class="legend-item lg-check"><span class="mono">一眼洞穿</span><span>强调色顶线自检</span></div>
        <div class="legend-item lg-tips"><span class="mono">Tips</span><span>灰底提示卡</span></div>
        <div class="legend-item lg-map"><span class="mono">通览 / 地图</span><span>墨色表头表格</span></div>
      </div>
      <p class="cover-note">中文两端对齐、避头尾、行高 1.8、不首行缩进；中文不用伪斜体。</p>
    </div>
  </div>
${FOOT_COMMON(outBase)}`;
}

// ---------- Magazine 版式（沿用原 forest-ink 样章） ----------
function magazineCss(theme) {
  return `
:root {
  ${themeCss(theme.tokens)}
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
}

// ---------- Swiss 版式（A4 印刷适配 guizang Swiss 规则） ----------
function swissCss(theme) {
  const tokens = withRgb(theme.tokens);
  return `
:root {
  ${themeCss(tokens)}
  --font-sans:"Inter","Noto Sans SC","Noto Sans CJK SC","Source Han Sans SC","PingFang SC","Microsoft YaHei",sans-serif;
  --font-mono:"JetBrains Mono","DejaVu Sans Mono","Noto Sans Mono",ui-monospace,monospace;
  --font-serif:var(--font-sans);
}
@page { size: A4; margin: 16mm 18mm 18mm; }
html { background: var(--paper); -webkit-print-color-adjust: exact; }
body {
  font-family: var(--font-sans);
  color: var(--text-body); font-size: 9.2pt; line-height: 1.8; font-weight: 400;
  margin: 0; padding: 0; letter-spacing: 0;
  line-break: strict; text-spacing-trim: normal; hanging-punctuation: allow-end;
  background: var(--paper);
}
p { margin: 0 0 1.7mm; text-align: justify; text-justify: inter-ideograph; widows: 2; orphans: 2; }
strong, b { color: var(--ink); font-weight: 600; }
em { font-style: normal; -webkit-text-emphasis: filled dot; text-emphasis: filled dot; -webkit-text-emphasis-position: under right; text-emphasis-position: under right; }
a { color: var(--accent-ink); }
.mono { font-family: var(--font-mono); font-size: .9em; letter-spacing: .01em; }
ul, ol { margin: 1.4mm 0 1.9mm; padding-left: 5.8mm; }
li { margin: .65mm 0; }
li::marker { color: var(--accent-ink); }
hr { border: 0; height: 0; margin: 5mm 0; }
code { font-family: var(--font-mono); font-size: .88em; background: var(--paper-2); padding: 0 .5mm; }

/* ---------- 封面：卡片语言、直角、零阴影 ---------- */
.cover { page-break-after: always; padding-top: 10mm; }
.cover-topline { display: flex; justify-content: space-between; align-items: baseline; font-family: var(--font-mono); font-size: 7.4pt; font-weight: 600; letter-spacing: .16em; color: var(--ink); background: var(--paper-2); padding: 2.2mm 3mm; }
.cover-kicker { display: inline-block; margin-top: 22mm; font-family: var(--font-mono); font-size: 8pt; font-weight: 700; letter-spacing: .2em; color: var(--accent-on-text); background: var(--accent); padding: 1.2mm 2.6mm; }
.cover-title { font-family: var(--font-sans); font-size: 40pt; font-weight: 200; letter-spacing: -0.01em; line-height: 1.15; color: var(--ink); margin: 3.5mm 0 2mm; border: none; padding: 0; text-align: left; }
.cover-sub { font-family: var(--font-sans); font-size: 13pt; font-weight: 400; color: var(--accent-ink); letter-spacing: .01em; }
.cover-lead { margin-top: 8mm; max-width: 150mm; font-size: 10pt; line-height: 1.85; color: var(--text-secondary); }
.cover-grid { display: grid; grid-template-columns: 1.15fr 1fr; gap: 5mm; margin-top: 10mm; }
.cover-card { background: var(--paper-2); border: none; border-radius: 0; padding: 4mm 4.5mm; }
.cover-card-title { font-family: var(--font-mono); font-size: 8pt; font-weight: 700; color: var(--accent-ink); letter-spacing: .12em; margin-bottom: 2.5mm; }
.cover-card ul { margin: 0; padding-left: 4mm; }
.cover-card li { font-size: 8.4pt; line-height: 1.65; margin: 1.5mm 0; }
.legend-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2mm; margin-bottom: 3mm; }
.legend-item { font-family: var(--font-sans); font-size: 7.2pt; line-height: 1.35; padding: 1.8mm 2mm; background: var(--paper); border: none; border-radius: 0; display: flex; flex-direction: column; gap: .8mm; color: var(--text-secondary); }
.legend-item .mono { color: var(--ink); font-weight: 700; }
.lg-conclusion { background: var(--accent-soft); }
.lg-conclusion .mono { color: var(--accent-ink); }
.lg-proof { background: transparent; border-top: 1px solid var(--line-strong); border-bottom: 1px solid var(--line-strong); }
.lg-example { background: var(--ink); color: var(--paper); }
.lg-example .mono { color: var(--paper); }
.lg-check { background: transparent; border-top: 2px solid var(--accent); }
.lg-tips { background: var(--paper); }
.lg-map { background: var(--paper); border-top: 2px solid var(--ink); }
.cover-note { font-family: var(--font-sans); font-size: 7.6pt; color: var(--text-secondary); line-height: 1.6; margin: 0; text-align: left; }
.cover-foot { margin-top: 12mm; padding-top: 3mm; border-top: 2px solid var(--ink); font-family: var(--font-sans); font-size: 8pt; color: var(--text-secondary); line-height: 1.85; }
.cover-foot b { font-family: var(--font-mono); font-size: .92em; font-weight: 700; color: var(--ink); }
.cover-credit { margin-top: 2mm; font-size: 7.2pt; color: var(--muted); }

/* ---------- 章标题：左齐、2px 墨线起节、浅灰大号节号 ---------- */
.chapter-kicker { font-family: var(--font-mono); font-size: 7.8pt; font-weight: 600; letter-spacing: .2em; color: var(--accent-ink); margin: 0 0 2.5mm; }
h1 { font-family: var(--font-sans); font-size: 24pt; font-weight: 200; letter-spacing: 0; line-height: 1.25; margin: 0 0 2mm; text-align: left; color: var(--ink); page-break-after: avoid; }
.chapter-sub { font-family: var(--font-mono); font-size: 7.8pt; letter-spacing: .04em; color: var(--muted); margin: 0 0 4.5mm; }
h2 { font-family: var(--font-sans); font-size: 14.5pt; font-weight: 300; line-height: 1.35; color: var(--ink); margin: 6.2mm 0 2.8mm; padding: 1.8mm 0 0; border: none; border-top: 2px solid var(--ink); letter-spacing: 0; page-break-after: avoid; }
h2 .sec-num { display: inline-block; font-family: var(--font-mono); font-size: 20pt; font-weight: 300; line-height: .9; color: rgba(var(--ink-rgb), .22); margin-right: 2.4mm; vertical-align: -.06em; letter-spacing: -.02em; }
h2 .sec-title { vertical-align: baseline; }
h3 { font-family: var(--font-sans); font-size: 10.2pt; font-weight: 500; color: var(--ink); margin: 4mm 0 1.8mm; padding-top: 1mm; border-top: 1px solid var(--ink); page-break-after: avoid; }
h3 .sec-num { font-family: var(--font-mono); font-size: 8.6pt; font-weight: 500; color: var(--accent-ink); margin-right: 1.6mm; letter-spacing: .02em; }

.mid { display: inline-block; font-family: var(--font-mono); font-size: 7.2pt; font-weight: 600; color: var(--paper); background: var(--ink); border: none; border-radius: 0; padding: .1mm 1.5mm; vertical-align: .35mm; margin-left: 1.6mm; letter-spacing: .06em; }
.diff { display: inline-block; font-family: var(--font-mono); font-size: 7.2pt; font-weight: 600; border: 1px solid var(--line-strong); border-radius: 0; padding: .1mm 1.5mm; vertical-align: .3mm; margin-left: 1.4mm; letter-spacing: .03em; color: var(--muted); }
.diff-mid { border-color: var(--accent-ink); color: var(--accent-ink); }

/* ---------- 表格：墨色表头 + 隔行极浅底 ---------- */
table { border-collapse: collapse; width: 100%; margin: 1.6mm 0 2.2mm; font-family: var(--font-sans); font-size: 8pt; line-height: 1.55; font-variant-numeric: tabular-nums; }
th, td { border: none; padding: 1mm 1.5mm; text-align: left; vertical-align: top; }
thead th, tr:first-child th { background: var(--ink); color: var(--paper); font-weight: 600; border-top: 2px solid var(--ink); }
tbody td, tr:not(:first-child) td { border-bottom: 1px solid rgba(var(--ink-rgb), .10); }
tbody tr:nth-child(even) td { background: rgba(var(--ink-rgb), .035); }
table strong { color: var(--accent-ink); font-weight: 700; }

/* ---------- 盒子：底色卡片，不描边 ---------- */
.box { margin: 3.1mm 0; padding: 0; page-break-inside: auto; }
.box p:last-child, .box ul:last-child, .box ol:last-child, .box table:last-child { margin-bottom: 0; }
.box-title { font-family: var(--font-mono); font-weight: 700; font-size: 7.4pt; letter-spacing: .12em; margin-bottom: 1.6mm; display: flex; align-items: center; gap: 1.5mm; color: var(--accent-ink); page-break-after: avoid; }

.box-lead { background: var(--accent); color: var(--accent-on-text); padding: 3.4mm 4mm; margin: 4mm 0; page-break-inside: avoid; }
.box-lead .box-title { color: rgba(var(--accent-on-text-rgb), .72); margin-bottom: 1.2mm; }
.box-lead strong, .box-lead b { color: var(--accent-on-text); }
.box-lead a { color: var(--accent-on-text); }

.box-method { background: var(--paper-2); padding: 2.8mm 3.2mm; page-break-inside: avoid; }

.box-conclusion { background: var(--accent-soft); padding: 2.8mm 3.2mm; page-break-inside: avoid; }
.box-conclusion .box-title { color: var(--accent-ink); font-size: 8pt; }
.box-conclusion .math-block { margin: 1.2mm 0; }

.box-proof { border-top: 1px solid rgba(var(--ink-rgb), .28); border-bottom: 1px solid rgba(var(--ink-rgb), .14); padding: 2mm 0; margin: 2.8mm 0; color: var(--text-body); font-size: 8.9pt; page-break-inside: auto; }
.box-proof .box-title { color: var(--muted); font-size: 7.2pt; margin-bottom: 1.2mm; }

.box-example { background: var(--paper-2); padding: 0 0 2.6mm; margin: 3.4mm 0; page-break-inside: auto; }
.box-example .box-title { background: var(--ink); color: var(--paper); padding: 1.4mm 3mm; margin-bottom: 2mm; font-size: 8pt; letter-spacing: .08em; }
.box-example > p, .box-example > .math-block, .box-example > ul, .box-example > ol,
.box-example > table, .box-example > div:not(.box-title) { margin-left: 3mm; margin-right: 3mm; }
.box-example .box-title strong, .box-example .box-title b { color: var(--paper); }

.box-check { border-top: 2px solid var(--accent); padding: 2.2mm 0 0; margin: 3.4mm 0; page-break-inside: avoid; }
.box-check .box-title { color: var(--accent-ink); }

.box-tips { background: var(--paper-2); padding: 2.6mm 3.2mm; margin: 3.2mm 0; font-size: 8.8pt; page-break-inside: avoid; }
.box-tips .box-title { color: var(--accent-ink); }

.box-answer { border-top: 1px solid var(--line-strong); padding: 2mm 0 0; margin: 3mm 0; font-size: 8.7pt; page-break-inside: auto; }
.box-answer .box-title { color: var(--muted); }

.box-map, .box-overview, .box-summary { border-top: 2px solid var(--ink); padding: 2.2mm 0 1.6mm; margin: 3.4mm 0; page-break-inside: avoid; }
.box-map .box-title, .box-overview .box-title, .box-summary .box-title { color: var(--ink); margin-bottom: 1.6mm; }
.box-map > table, .box-overview > table, .box-summary > table { margin: 0; width: 100%; }
.box-overview > table { font-size: 7.6pt; }
.box-overview th:nth-child(1), .box-overview td:nth-child(1) { width: 9%; }
.box-overview th:nth-child(2), .box-overview td:nth-child(2) { width: 42%; }
.box-overview th:nth-child(3), .box-overview td:nth-child(3) { width: 29%; }
.box-overview th:nth-child(4), .box-overview td:nth-child(4) { width: 20%; }

/* ---------- 插图：直角、左对齐图注、顶部墨线 ---------- */
.diagram { margin: 3.8mm auto 4.2mm; page-break-inside: avoid; max-width: 84%; }
#fig5-3-existence-hyperbola { max-width: 72%; }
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
.diagram figcaption { font-family: var(--font-sans); font-size: 7.8pt; color: var(--text-secondary); margin-top: 1.6mm; padding-top: 1mm; border-top: 1px solid var(--ink); line-height: 1.55; text-align: left; }

/* ---------- 公式 ---------- */
.math-block { margin: 1.5mm 0; text-align: center; page-break-inside: avoid; }
.math-err { color: #9b2c2c; }
.katex { font-size: 1.02em; }
.katex-display { margin: .9mm 0; }
`;
}

async function buildVariant(theme, browser) {
  const started = Date.now();
  const { style } = theme;
  const outBase = `${BASE_NAME}-${STYLES[style].label}-${theme.name}`;
  const outHtml = path.join(SAMPLE_DIR, `${outBase}.html`);
  const outPdf = path.join(SAMPLE_DIR, `${outBase}.pdf`);

  const css = style === 'magazine' ? magazineCss(theme) : swissCss(theme);
  const cover = style === 'magazine' ? magazineCover(theme, outBase) : swissCover(theme, outBase);
  const bodyHtml = getBody(style);

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>圆锥曲线教程 · 版式样章（5 中点与方向方法） · ${theme.name}</title>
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

  fs.writeFileSync(outHtml, html, 'utf8');
  console.log(`[${theme.id}] HTML 已生成:`, outHtml, `(${(html.length / 1024).toFixed(1)} KB)`);

  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1200, height: 1600 });
    await page.goto(pathToFileURL(outHtml).href, { waitUntil: 'load', timeout: 180000 });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await page.pdf({
      path: outPdf,
      timeout: 900000,
      format: 'A4',
      printBackground: true,
      outline: true,
      displayHeaderFooter: false,
    });
  } finally {
    await page.close();
  }

  const totalPages = Number(run('qpdf', ['--show-npages', outPdf]).trim());
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sample-numbers-'));
  try {
    const psPath = path.join(tmpDir, 'numbers.ps');
    const numsPath = path.join(tmpDir, 'numbers.pdf');
    const mergedPath = path.join(tmpDir, 'merged.pdf');
    fs.writeFileSync(psPath, `%!PS
<< /PageSize [595.92 841.92] >> setpagedevice
/Helvetica findfont 7 scalefont setfont
${psRgb(theme.tokens.muted)} setrgbcolor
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
  ${psRgb(theme.tokens.paper)} setrgbcolor
  newpath -5 -5 moveto 605 -5 lineto 605 850 lineto -5 850 lineto closepath fill
  showpage
} for
`);
    run('gs', ['-q', '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite',
      '-dDEVICEWIDTHPOINTS=595.92', '-dDEVICEHEIGHTPOINTS=841.92', '-dFIXEDMEDIA',
      `-sOutputFile=${bgPath}`, bgPsPath]);
    const footerPath = path.join(tmpDir, 'footer.pdf');
    await makeFooterPdf(footerPath, totalPages, '圆锥曲线教程 · 版式样章　/　5 中点与方向方法', theme.tokens.muted, browser);
    const underPath = path.join(tmpDir, 'under.pdf');
    const footPath = path.join(tmpDir, 'foot.pdf');
    run('qpdf', [outPdf, '--underlay', bgPath, '--', underPath]);
    run('qpdf', [underPath, '--overlay', footerPath, '--', footPath]);
    run('qpdf', [footPath, '--overlay', numsPath, '--', mergedPath]);
    fs.copyFileSync(mergedPath, outPdf);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const st = fs.statSync(outPdf);
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`[${theme.id}] PDF 完成:`, outPdf, `(${(st.size / 1024).toFixed(0)} KB，${totalPages} 页，${secs}s)`);
}

const startedAll = Date.now();
const browser = await launchBrowser();
try {
  const queue = variants.slice();
  const worker = async () => {
    while (queue.length) await buildVariant(queue.shift(), browser);
  };
  await Promise.all(Array.from({ length: Math.min(jobs, variants.length) }, worker));
} finally {
  await browser.close();
  katexRenderer.save();
}
const ks = katexRenderer.stats();
if (ks.hits + ks.misses) console.log(`KaTeX 缓存: 命中 ${ks.hits}，新渲染 ${ks.misses}`);
console.log(`${variants.length} 份样章完成，用时 ${((Date.now() - startedAll) / 1000).toFixed(1)}s`);
