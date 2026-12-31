// 生成第 5 章各样章插图到 样例/figures/*.html
import path from 'node:path';
import { createFigure, writeFigure, ROOT } from './engine.mjs';

const OUT = path.join(ROOT, '样例/figures');
const f = n => Number(n.toFixed(2));

// ---------- 图 5-1：中点弦 ----------
{
  const w = 660, h = 330;
  const cx0 = 330, cy0 = 168, s = 62;
  const a2 = 4, b2 = 3;
  const toS = ([x, y]) => [cx0 + x * s, cy0 - y * s];
  const M = [1, 1];
  const T = M[0] ** 2 / a2 + M[1] ** 2 / b2;
  const t = Math.sqrt((1 - T) / (a2 * M[1] ** 2 + b2 * M[0] ** 2));
  const u = -a2 * M[1] * t, v = b2 * M[0] * t;
  const A = [M[0] + u, M[1] + v];
  const B = [M[0] - u, M[1] - v];
  const [As, Bs, Ms, Os] = [toS(A), toS(B), toS(M), toS([0, 0])];

  const html = createFigure({
    id: 'fig5-1-midpoint-chord',
    viewBox: `0 0 ${w} ${h}`,
    caption: '图 5-1　中点弦：两条端点方程相减，消去平方项，只留下中点与斜率的关系。',
    alt: '椭圆中一条弦 AB 的中点为 M，连线 OM 与弦 AB 的斜率乘积为负 b 方比 a 方',
  }, ctx => {
    ctx.line(toS([-2.45, 0])[0], toS([0, 0])[1], toS([2.45, 0])[0], toS([0, 0])[1], 'fig-axis');
    ctx.line(toS([0, -1.9])[0], toS([0, -1.9])[1], toS([0, 1.9])[0], toS([0, 1.9])[1], 'fig-axis');
    ctx.ellipse(cx0, cy0, 2 * s, Math.sqrt(3) * s, 'fig-curve');
    ctx.line(Os[0], Os[1], Ms[0], Ms[1], 'fig-aux-accent');
    ctx.line(As[0], As[1], Bs[0], Bs[1], 'fig-chord');
    ctx.dot(As[0], As[1], 'fig-dot');
    ctx.dot(Bs[0], Bs[1], 'fig-dot');
    ctx.dot(Ms[0], Ms[1], 'fig-dot-accent', 3.6);
    ctx.dot(Os[0], Os[1], 'fig-dot');

    ctx.label(As[0] - 9, As[1] - 7, 'A', { anchor: 'end' });
    ctx.label(Bs[0] + 9, Bs[1] + 8, 'B', { anchor: 'start' });
    ctx.label(Ms[0] + 9, Ms[1] - 8, 'M', { anchor: 'start' });
    ctx.label(Os[0] - 8, Os[1] + 12, 'O', { anchor: 'end' });
    ctx.label(toS([1.66, 0.86])[0], toS([1.66, 0.86])[1], 'k_{AB}=-\\dfrac34', { anchor: 'start' });
    ctx.label(toS([0.22, 0.56])[0], toS([0.22, 0.56])[1], 'k_{OM}=1', { anchor: 'end' });
    ctx.label(26, 308, 'k_{AB}\\cdot k_{OM}=-\\dfrac{b^2}{a^2}=-\\dfrac34', { anchor: 'start' });
  });
  writeFigure(path.join(OUT, 'fig5-1-midpoint-chord.html'), html);
}

// ---------- 图 5-2：平行弦中点轨迹 ----------
{
  const w = 660, h = 340;
  const cx0 = 330, cy0 = 172, s = 66;
  const toS = ([x, y]) => [cx0 + x * s, cy0 - y * s];
  const k = 1;
  const ms = [-2.1, -1.05, 0.75, 1.9];

  const chord = m => {
    // y = x + m 与 x^2/4 + y^2/3 = 1
    const disc = 336 - 48 * m * m;
    const sq = Math.sqrt(disc);
    const x1 = (-8 * m - sq) / 14, x2 = (-8 * m + sq) / 14;
    return { A: [x1, x1 + m], B: [x2, x2 + m] };
  };
  const midpoint = m => [-4 * m / 7, 3 * m / 7];

  const html = createFigure({
    id: 'fig5-2-parallel-chords',
    viewBox: `0 0 ${w} ${h}`,
    caption: '图 5-2　斜率为 k 的平行弦，其中点落在过中心、斜率为 (e²−1)/k 的直线上（中心除外）。',
    alt: '椭圆中一族斜率为 1 的平行弦，它们的中点共线，轨迹直线过中心且斜率为负四分之三',
  }, ctx => {
    ctx.line(toS([-2.45, 0])[0], toS([0, 0])[1], toS([2.45, 0])[0], toS([0, 0])[1], 'fig-axis');
    ctx.line(toS([0, -1.9])[0], toS([0, -1.9])[1], toS([0, 1.9])[0], toS([0, 1.9])[1], 'fig-axis');
    ctx.ellipse(cx0, cy0, 2 * s, Math.sqrt(3) * s, 'fig-curve');

    // 中点轨迹直线 y = -3/4 x
    const p1 = toS([-2.35, 1.7625]), p2 = toS([2.35, -1.7625]);
    ctx.line(p1[0], p1[1], p2[0], p2[1], 'fig-aux-accent');

    for (const m of ms) {
      const { A, B } = chord(m);
      const a = toS(A), b = toS(B);
      const highlight = Math.abs(m - 0.75) < 1e-9;
      ctx.line(a[0], a[1], b[0], b[1], highlight ? 'fig-chord' : 'fig-line-soft');
      const q = toS(midpoint(m));
      ctx.dot(q[0], q[1], 'fig-dot-accent', 3.2);
    }
    const O = toS([0, 0]);
    ctx.dot(O[0], O[1], 'fig-dot');
    ctx.label(O[0] - 8, O[1] + 13, 'O', { anchor: 'end' });

    const { A: A1, B: B1 } = chord(0.75);
    const mid1 = toS([(A1[0] + B1[0]) / 2, (A1[1] + B1[1]) / 2]);
    ctx.label(mid1[0] + 12, mid1[1] - 10, 'M', { anchor: 'start' });
    ctx.label(toS([1.62, 0.36])[0], toS([1.62, 0.36])[1], 'k=1', { anchor: 'start' });
    const qEnd = toS([-1.72, 1.29]);
    ctx.plain(qEnd[0] - 8, qEnd[1] - 10, '中点轨迹', { anchor: 'end' });
    ctx.label(26, 318, 'k_{OM}=\\dfrac{e^2-1}{k}=-\\dfrac34', { anchor: 'start' });
  });
  writeFigure(path.join(OUT, 'fig5-2-parallel-chords.html'), html);
}

// ---------- 图 5-3：双曲线中点弦存在性区域 ----------
{
  const w = 660, h = 360;
  const cx0 = 330, cy0 = 180, s = 36;
  const a = 2, b = Math.sqrt(3);
  const toS = ([x, y]) => [cx0 + x * s, cy0 - y * s];
  const XMAX = 5.5;

  // 单支双曲线是一条连通曲线：从下支外端 → 顶点 → 上支外端，不能在外端封一条竖线
  const hyperPath = (ctx, side) => {
    const ptsU = [], ptsL = [];
    for (let i = 0; i <= 80; i++) {
      const x = a + (XMAX - a) * i / 80;
      const y = b * Math.sqrt(Math.max(0, (x * x) / (a * a) - 1));
      ptsU.push(toS([side * x, y]));
      ptsL.push(toS([side * x, -y]));
    }
    const pts = ptsL.reverse().concat(ptsU.slice(1));
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join(' ');
    ctx.path(d, 'fig-curve');
  };

  // 区域 0≤S≤1 的完整切片：
  // |x|≤a 时 |y|≤(b/a)|x|（以 x 轴为下界）；|x|≥a 时双曲线与渐近线之间
  const bandPath = (side, sign) => {
    const lower = [], upper = [];
    const N = 90;
    for (let i = 0; i <= N; i++) {
      const x = XMAX * i / N;
      const yIn = x <= a ? 0 : b * Math.sqrt(Math.max(0, (x * x) / (a * a) - 1));
      const yOut = (b / a) * x;
      lower.push(toS([side * x, sign * yIn]));
      upper.push(toS([side * x, sign * yOut]));
    }
    const pts = lower.concat(upper.reverse());
    return pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + ' Z';
  };

  const html = createFigure({
    id: 'fig5-3-existence-hyperbola',
    viewBox: `0 0 ${w} ${h}`,
    caption: '图 5-3　双曲线中点弦的存在区域：阴影区 0≤S≤1（渐近线与双曲线之间，以及两渐近线夹出的中心区域）无中点弦；曲线上的点只能作切线；中心 O 例外。',
    alt: '双曲线两支与渐近线之间的阴影区表示 0≤S≤1 的无中点弦区域，曲线外侧与上下区域分别标出 S>1 与 S<0',
  }, ctx => {
    // 阴影带（先画，压在曲线下面）
    for (const side of [-1, 1]) for (const sign of [-1, 1]) {
      ctx.path(bandPath(side, sign), 'fig-band');
    }
    // 坐标轴
    ctx.line(toS([-6.4, 0])[0], toS([0, 0])[1], toS([6.4, 0])[0], toS([0, 0])[1], 'fig-axis');
    ctx.line(toS([0, -4.6])[0], toS([0, -4.6])[1], toS([0, 4.6])[0], toS([0, 4.6])[1], 'fig-axis');
    // 渐近线
    for (const sign of [-1, 1]) {
      const p1 = toS([-5.2, sign * (b / a) * 5.2]);
      const p2 = toS([5.2, sign * (b / a) * 5.2]);
      ctx.line(p1[0], p1[1], p2[0], p2[1], 'fig-aux');
    }
    // 双曲线两支
    hyperPath(ctx, 1);
    hyperPath(ctx, -1);
    const O = toS([0, 0]);
    ctx.dot(O[0], O[1], 'fig-dot');
    ctx.label(O[0] - 8, O[1] + 13, 'O', { anchor: 'end' });

    ctx.plain(toS([0, 3.95])[0], toS([0, 3.95])[1], 'S < 0：存在', { anchor: 'center', cls: 'fig-note' });
    ctx.plain(toS([5.05, -0.5])[0], toS([5.05, -0.5])[1], 'S > 1：存在', { anchor: 'start', cls: 'fig-note' });
    ctx.label(toS([3.05, 2.1])[0] + 10, toS([3.05, 2.1])[1], '0\\le S\\le1', { anchor: 'start', cls: 'fig-note' });
  });
  writeFigure(path.join(OUT, 'fig5-3-existence-hyperbola.html'), html);
}
