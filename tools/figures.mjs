// 代码生成 SVG 插图：几何由方程算出，不手描坐标。
// 用法：node tools/figures.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'figures');

const STYLE = `
  .ink { fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
  .thick { fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; }
  .ln { fill:none; stroke:currentColor; stroke-width:1.3; opacity:.8; }
  .dash { fill:none; stroke:currentColor; stroke-width:1.2; stroke-dasharray:6 5; opacity:.55; }
  .thin { fill:none; stroke:currentColor; stroke-width:1; stroke-dasharray:2.5 4; opacity:.4; }
  .dot { fill:currentColor; }
  .lbl { fill:currentColor; font:600 14px/1.3 system-ui,-apple-system,"Noto Sans CJK SC","Segoe UI",sans-serif; }
  .lbl-s { fill:currentColor; font:600 13px/1.3 system-ui,-apple-system,"Noto Sans CJK SC","Segoe UI",sans-serif; }
  .sub { fill:currentColor; font:12px/1.4 system-ui,-apple-system,"Noto Sans CJK SC","Segoe UI",sans-serif; opacity:.72; }
  .eq { fill:currentColor; font:italic 14px/1.3 Georgia,"Times New Roman",serif; opacity:.88; }
  .box { fill:none; stroke:currentColor; stroke-width:1.4; rx:8; }
  .num { fill:currentColor; opacity:.55; font:600 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif; }
`;

const defs = `<defs><marker id="ar" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 z" fill="currentColor" opacity=".7"/></marker></defs>`;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const T = (x, y, s, cls = 'lbl', anchor = 'start') =>
  `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}">${esc(s)}</text>`;

function svg({ viewBox, title, body }) {
  const [ , , w, h] = viewBox.split(' ').map(Number);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">
  <style>${STYLE}</style>
  ${defs}
${body}
</svg>
`;
}

const P = (x, y) => [x, y];
const f = n => Number(n.toFixed(2));

// ---------- 图 1：六步主流程 ----------
function methodLoop() {
  const steps = [
    ['读题定结构', '源、型、界'],
    ['选表示', '坐标 / 参数 / 极坐标'],
    ['译条件', '结构 → 代数式'],
    ['列方程', '二次方程或方程组'],
    ['两根化', '韦达 / 点差 / 判别式'],
    ['验边界', 'Δ、斜率、分支、范围'],
  ];
  const w = 128, h = 68, gap = 14, x0 = 29, y = 42;
  const cx = i => x0 + i * (w + gap) + w / 2;
  let b = '';
  steps.forEach(([a, c], i) => {
    const x = x0 + i * (w + gap);
    b += `<rect class="box" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
    b += T(x + w / 2, y + 28, a, 'lbl', 'middle');
    b += T(x + w / 2, y + 49, c, 'sub', 'middle');
    b += `<text class="num" x="${x + 11}" y="${y + 16}">${i + 1}</text>`;
    if (i < steps.length - 1) {
      b += `<line class="ln" x1="${x + w + 1}" y1="${y + h / 2}" x2="${x + w + gap - 2}" y2="${y + h / 2}" marker-end="url(#ar)"/>`;
    }
  });
  // 验边界不过 → 换表示或回退
  const y2 = 155;
  b += `<path class="dash" d="M ${cx(5)} ${y + h} L ${cx(5)} ${y2} L ${cx(1)} ${y2} L ${cx(1)} ${y + h + 2}" marker-end="url(#ar)"/>`;
  b += T((cx(5) + cx(1)) / 2, y2 - 9, '边界不过：换表示，或回退一层重选结构', 'sub', 'middle');
  b += T(29, 24, '六步主流程', 'lbl');
  b += T(874, 24, '每一步都可逆查：为什么这样选？', 'sub', 'end');
  return svg({ viewBox: '0 0 900 190', title: '六步主流程：读题定结构、选表示、译条件、列方程、两根化、验边界', body: b });
}

// ---------- 图 2：弦坐标 (s,q) ----------
function chordParams() {
  const c = [330, 210], a = 170, b = 105;
  // 归一化圆中直线 (1-q)X + sY = 1+q，取 s=2, q=0.2
  const s = 2, q = 0.2;
  const A = [1 - q, s], Bline = -(1 + q); // A x + B y + C = 0? (1-q)X+sY-(1+q)=0
  const n2 = A[0] ** 2 + A[1] ** 2;
  const d = (1 + q) / Math.sqrt(n2);
  const foot = [A[0] * (1 + q) / n2, A[1] * (1 + q) / n2];
  const half = Math.sqrt(1 - d * d);
  const dir = [-A[1] / Math.sqrt(n2), A[0] / Math.sqrt(n2)];
  const U = [foot[0] + half * dir[0], foot[1] + half * dir[1]];
  const V = [foot[0] - half * dir[0], foot[1] - half * dir[1]];
  const toXY = ([u, v]) => [c[0] + a * u, c[1] - b * v];
  const Ap = toXY(U), Bp = toXY(V);
  let g = '';
  g += `<line class="thin" x1="${c[0] - 205}" y1="${c[1]}" x2="${c[0] + 205}" y2="${c[1]}"/>`;
  g += `<line class="thin" x1="${c[0]}" y1="${c[1] - 125}" x2="${c[0]}" y2="${c[1] + 125}"/>`;
  g += `<ellipse class="ink" cx="${c[0]}" cy="${c[1]}" rx="${a}" ry="${b}"/>`;
  g += `<line class="thick" x1="${f(Ap[0])}" y1="${f(Ap[1])}" x2="${f(Bp[0])}" y2="${f(Bp[1])}"/>`;
  g += `<circle class="dot" cx="${f(Ap[0])}" cy="${f(Ap[1])}" r="3.5"/>`;
  g += `<circle class="dot" cx="${f(Bp[0])}" cy="${f(Bp[1])}" r="3.5"/>`;
  g += `<circle class="dot" cx="${c[0]}" cy="${c[1]}" r="2.6"/>`;
  g += T(c[0] - 7, c[1] + 17, 'O', 'eq');
  g += T(Ap[0] - 8, Ap[1] - 9, 'A(t₁)', 'lbl-s', 'end');
  g += T(Bp[0] + 8, Bp[1] - 7, 'B(t₂)', 'lbl-s');
  g += T(40, 374, '(1 − q)·X + s·Y = 1 + q', 'eq');
  g += T(40, 394, 'X = x / a，Y = y / b', 'sub');
  g += T(40, 420, '一条弦由 s、q 两个数决定；把直线与椭圆联立，端点就是两个根。', 'sub');
  return svg({ viewBox: '0 0 700 440', title: '椭圆的一条弦由两个数 s、q 决定', body: g });
}

// ---------- 图 3：两条切线夹角 ----------
function twoTangents() {
  const c = [300, 220], a = 150, b = 95;
  const Pxy = [520, 80];
  const px = (Pxy[0] - c[0]) / a, py = (c[1] - Pxy[1]) / b; // 归一化坐标 (u,v)
  const n = [px, py], nn = n[0] ** 2 + n[1] ** 2;
  const d = 1 / Math.sqrt(nn);
  const foot = [px / nn, py / nn];
  const half = Math.sqrt(1 - d * d);
  const dir = [-py / Math.sqrt(nn), px / Math.sqrt(nn)];
  const U = [foot[0] + half * dir[0], foot[1] + half * dir[1]];
  const V = [foot[0] - half * dir[0], foot[1] - half * dir[1]];
  const toXY = ([u, v]) => [c[0] + a * u, c[1] - b * v];
  const A = toXY(U), B = toXY(V);
  // 角弧
  const ang = Q => Math.atan2(Q[1] - Pxy[1], Q[0] - Pxy[0]);
  const a1 = ang(A), a2 = ang(B);
  const r = 58;
  const arcEnd = [Pxy[0] + r * Math.cos(a2), Pxy[1] + r * Math.sin(a2)];
  const sweep = 1;
  let g = '';
  g += `<line class="thin" x1="${c[0] - 185}" y1="${c[1]}" x2="${c[0] + 185}" y2="${c[1]}"/>`;
  g += `<line class="thin" x1="${c[0]}" y1="${c[1] - 115}" x2="${c[0]}" y2="${c[1] + 115}"/>`;
  g += `<ellipse class="ink" cx="${c[0]}" cy="${c[1]}" rx="${a}" ry="${b}"/>`;
  g += `<line class="dash" x1="${f(A[0])}" y1="${f(A[1])}" x2="${f(B[0])}" y2="${f(B[1])}"/>`;
  g += `<line class="thick" x1="${Pxy[0]}" y1="${Pxy[1]}" x2="${f(A[0])}" y2="${f(A[1])}"/>`;
  g += `<line class="thick" x1="${Pxy[0]}" y1="${Pxy[1]}" x2="${f(B[0])}" y2="${f(B[1])}"/>`;
  g += `<path class="ln" d="M ${f(Pxy[0] + r * Math.cos(a1))} ${f(Pxy[1] + r * Math.sin(a1))} A ${r} ${r} 0 0 ${sweep} ${f(arcEnd[0])} ${f(arcEnd[1])}"/>`;
  g += `<circle class="dot" cx="${Pxy[0]}" cy="${Pxy[1]}" r="3.6"/>`;
  g += `<circle class="dot" cx="${f(A[0])}" cy="${f(A[1])}" r="3.2"/>`;
  g += `<circle class="dot" cx="${f(B[0])}" cy="${f(B[1])}" r="3.2"/>`;
  g += `<circle class="dot" cx="${c[0]}" cy="${c[1]}" r="2.6"/>`;
  g += T(Pxy[0] + 8, Pxy[1] - 8, 'P', 'lbl');
  g += T(A[0] + 8, A[1] + 15, 'A', 'lbl-s');
  g += T(B[0] - 10, B[1] - 8, 'B', 'lbl-s', 'end');
  g += T(c[0] - 7, c[1] + 17, 'O', 'eq');
  g += T(466, 132, 'θ', 'eq');
  g += T(40, 374, '过 P 作椭圆的两条切线，切点为 A、B；切点弦 AB 是 P 的极线。', 'sub');
  g += T(40, 396, '两条切线的斜率 k₁、k₂ 满足同一个二次方程，夹角 θ 由它直接读出。', 'sub');
  return svg({ viewBox: '0 0 720 430', title: '过椭圆外一点作两条切线：切点弦是极线，夹角由两切线斜率决定', body: g });
}

fs.writeFileSync(path.join(OUT, 'fig-method-loop.svg'), methodLoop());
fs.writeFileSync(path.join(OUT, 'fig-chord-params.svg'), chordParams());
fs.writeFileSync(path.join(OUT, 'fig-two-tangents.svg'), twoTangents());
console.log('generated 3 figures');
