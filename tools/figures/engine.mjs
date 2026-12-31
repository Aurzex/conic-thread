// v7 插图引擎：几何用代码算坐标，描边用内联 SVG，标签用 KaTeX HTML 叠加。
// 颜色/字体全部走页面 CSS 变量（与正文设计系统共用）；输出 <figure class="diagram"> 片段，由 build 内联进书稿。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '../..');
const require = createRequire(path.join(ROOT, 'build/package.json'));
const katex = require('katex');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = n => Number(n.toFixed(2));

function renderTex(tex) {
  const src = String(tex).replace(/^\$+|\$+$/g, '');
  return katex.renderToString(src, { displayMode: false, throwOnError: false, strict: false, output: 'html' });
}

export function createFigure({ id, viewBox = '0 0 660 340', caption = '', alt = '' }, draw) {
  const [, , vw, vh] = viewBox.split(/\s+/).map(Number);
  const ctx = {
    vw, vh,
    _defs: [],
    els: [],
    labels: [],
    raw(s) { this.els.push(String(s)); return this; },
    line(x1, y1, x2, y2, cls = 'fig-line') {
      this.els.push(`<line class="${cls}" x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}"/>`);
      return this;
    },
    path(d, cls = 'fig-curve') {
      this.els.push(`<path class="${cls}" d="${d}"/>`);
      return this;
    },
    ellipse(cx, cy, rx, ry, cls = 'fig-curve') {
      this.els.push(`<ellipse class="${cls}" cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(rx)}" ry="${fmt(ry)}"/>`);
      return this;
    },
    dot(x, y, cls = 'fig-dot', r = 3.1) {
      this.els.push(`<circle class="${cls}" cx="${fmt(x)}" cy="${fmt(y)}" r="${r}"/>`);
      return this;
    },
    label(x, y, tex, opts = {}) {
      const anchor = opts.anchor || 'center';
      const extra = opts.cls ? ` ${opts.cls}` : '';
      this.labels.push(
        `<span class="fig-label fig-${anchor}${extra}" style="left:${fmt(x / vw * 100)}%;top:${fmt(y / vh * 100)}%">${renderTex(tex)}</span>`
      );
      return this;
    },
    plain(x, y, text, opts = {}) {
      const anchor = opts.anchor || 'center';
      const extra = opts.cls ? ` ${opts.cls}` : '';
      this.labels.push(
        `<span class="fig-label fig-plain fig-${anchor}${extra}" style="left:${fmt(x / vw * 100)}%;top:${fmt(y / vh * 100)}%">${esc(text)}</span>`
      );
      return this;
    },
    defs(s) { this._defs.push(s); return this; },
  };
  draw(ctx);
  const altText = alt || caption.replace(/\s+/g, ' ');
  return `<figure class="diagram" id="${esc(id)}" role="img" aria-label="${esc(altText)}">
  <div class="fig-stage">
    <svg class="fig-svg" viewBox="${viewBox}" aria-hidden="true" focusable="false">
      <defs>
        <marker id="fig-ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L8,5 L0,9 z" fill="var(--ink)"/></marker>
        <pattern id="fig-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="6" height="6" fill="var(--accent-soft)" opacity=".62"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--accent)" stroke-width="1" opacity=".42"/></pattern>
        ${ctx._defs.join('\n        ')}
      </defs>
      ${ctx.els.join('\n      ')}
    </svg>
    ${ctx.labels.join('\n    ')}
  </div>
  ${caption ? `<figcaption>${caption}</figcaption>` : ''}
</figure>`;
}

export function writeFigure(file, html) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html + '\n', 'utf8');
  console.log('figure →', path.relative(ROOT, file));
}
