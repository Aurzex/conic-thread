// 生成全书 15 张插图（替换旧 SVG）：代码算坐标 + 内联 SVG + KaTeX 标签
import path from 'node:path';
import { createFigure, writeFigure, ROOT } from './engine.mjs';
const OUT = path.join(ROOT, 'figures');
const f = n => Number(n.toFixed(2));
const D = Math.PI / 180;
const rot = (p, c, deg) => { const a=deg*D, x=p[0]-c[0], y=p[1]-c[1]; return [c[0]+x*Math.cos(a)-y*Math.sin(a), c[1]+x*Math.sin(a)+y*Math.cos(a)]; };
const norm = v => { const L=Math.hypot(...v)||1; return v.map(x=>x/L); };
const dotp=(a,b)=>a[0]*b[0]+a[1]*b[1];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const lineInter = (p1,p2,p3,p4) => { const d1=[p2[0]-p1[0],p2[1]-p1[1]], d2=[p4[0]-p3[0],p4[1]-p3[1]]; const den=cross(d1,d2); if(Math.abs(den)<1e-9) return null; const t=cross([p3[0]-p1[0],p3[1]-p1[1]],d2)/den; return [p1[0]+t*d1[0], p1[1]+t*d1[1]]; };
const reflectPoint = (p, l1, l2) => { const d=[l2[0]-l1[0],l2[1]-l1[1]]; const t=dotp([p[0]-l1[0],p[1]-l1[1]],d)/dotp(d,d); const foot=[l1[0]+t*d[0],l1[1]+t*d[1]]; return [2*foot[0]-p[0],2*foot[1]-p[1]]; };

// 1. 六步主流程
{
  const steps=[['读题定结构','源 · 型 · 界'],['选表示','坐标 / 参数 / 极坐标'],['译条件','结构 → 代数式'],['列方程','二次方程或方程组'],['两根化','韦达 / 点差 / 判别式'],['验边界','Δ、斜率、分支、范围']];
  const w=128,h=64,gap=14,x0=29,y=44;
  const html=createFigure({id:'fig-method-loop',viewBox:'0 0 900 190',caption:'图 1　六步主流程：读题定结构、选表示、译条件、列方程、两根化、验边界；边界不过时换表示或回退一层。',alt:'六步解题主流程框图'},ctx=>{
    steps.forEach(([a,c],i)=>{
      const x=x0+i*(w+gap);
      ctx.raw(`<rect class="fig-node" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>`);
      ctx.plain(x+w/2,y+26,a,{anchor:'center',cls:'fig-ax'});
      ctx.plain(x+w/2,y+48,c,{anchor:'center'});
      ctx.plain(x+10,y+15,String(i+1),{anchor:'end',cls:'fig-note'});
      if(i<steps.length-1) ctx.line(x+w+2,y+h/2,x+w+gap-2,y+h/2,'fig-line');
    });
    const cx=i=>x0+i*(w+gap)+w/2;
    ctx.raw(`<path class="fig-aux-accent" d="M ${cx(5)} ${y+h} L ${cx(5)} 154 L ${cx(1)} 154 L ${cx(1)} ${y+h+3}" marker-end="url(#fig-ar)"/>`);
    ctx.plain((cx(5)+cx(1))/2,143,'边界不过：换表示，或回退一层重选结构',{anchor:'center',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,'fig-method-loop.html'),html);
}
// 2. Thales 压缩
{
  const html=createFigure({id:'thales-squash',viewBox:'0 0 680 300',caption:'图 2　Thales 定理在压缩下的像：圆上的直角 k₁k₂=-1 变成椭圆上的 k₁k₂=e²-1=-σ²。',alt:'圆上的直径所对直角经压缩变成椭圆上的斜率积定值'},ctx=>{
    const c=[170,160], R=105, sig=0.62;
    ctx.line(c[0]-R-20,c[1],c[0]+R+20,c[1],'fig-axis'); ctx.line(c[0],c[1]-R-10,c[0],c[1]+R+10,'fig-axis');
    ctx.ellipse(c[0],c[1],R,0,'fig-curve'); ctx.raw(`<circle class="fig-curve" cx="${c[0]}" cy="${c[1]}" r="${R}" opacity=".35"/>`);
    ctx.ellipse(c[0],c[1],R,R*sig,'fig-curve');
    const P=[c[0]+R*Math.cos(-55*D), c[1]+R*Math.sin(-55*D)];
    const A=[c[0]-R,c[1]], B=[c[0]+R,c[1]];
    ctx.line(A[0],A[1],B[0],B[1],'fig-aux');
    ctx.line(A[0],A[1],P[0],P[1],'fig-chord'); ctx.line(B[0],B[1],P[0],P[1],'fig-chord');
    ctx.dot(A[0],A[1],'fig-dot'); ctx.dot(B[0],B[1],'fig-dot'); ctx.dot(P[0],P[1],'fig-dot-accent',3.6);
    ctx.label(P[0]+8,P[1]-6,'P',{anchor:'start'}); ctx.label(A[0]-6,A[1]+14,'A',{anchor:'end'}); ctx.label(B[0]+6,B[1]+14,'B',{anchor:'start'});
    // 压缩后对应点（右图）
    const c2=[480,160], R2=105, sig2=0.62;
    ctx.line(c2[0]-R2-20,c2[1],c2[0]+R2+20,c2[1],'fig-axis'); ctx.line(c2[0],c2[1]-R2-10,c2[0],c2[1]+R2+10,'fig-axis');
    ctx.ellipse(c2[0],c2[1],R2,R2*sig2,'fig-curve');
    const A2=[c2[0]-R2,c2[1]], B2=[c2[0]+R2,c2[1]], P2=[c2[0]+R2*Math.cos(-55*D), c2[1]+R2*sig2*Math.sin(-55*D)];
    ctx.line(A2[0],A2[1],P2[0],P2[1],'fig-chord'); ctx.line(B2[0],B2[1],P2[0],P2[1],'fig-chord');
    ctx.dot(P2[0],P2[1],'fig-dot-accent',3.6);
    ctx.label(P2[0]+8,P2[1]-6,'P\'',{anchor:'start'});
    ctx.label(c2[0], 282,'k₁k₂=-σ²=e²-1',{anchor:'center'});
  });
  writeFigure(path.join(OUT,'thales-squash.html'),html);
}
// 3. sigma 轴
{
  const html=createFigure({id:'sigma-axis',viewBox:'0 0 680 210',caption:'图 3　统一关系 e²+σ²=1：圆 e=0，椭圆 0<e<1，抛物线 e=1，双曲线 e>1（σ²<0 为代数形式）。',alt:'离心率轴展示圆、椭圆、抛物线与双曲线的位置'},ctx=>{
    const x0=70,x1=630,y=112;
    ctx.line(x0,y,x1,y,'fig-line');
    ctx.raw(`<rect class="fig-bar" x="${x0}" y="${y-10}" width="180" height="20"/>`);
    ctx.raw(`<rect class="fig-bar" x="${x0+180}" y="${y-10}" width="180" height="20" opacity=".55"/>`);
    ctx.raw(`<rect class="fig-bar" x="${x0+360}" y="${y-10}" width="80" height="20" opacity=".35"/>`);
    ctx.raw(`<rect class="fig-bar" x="${x0+440}" y="${y-10}" width="120" height="20" opacity=".25"/>`);
    for(const [x,lab] of [[x0,'O'],[x0+180,'e=1'],[x1,'e']]){
      ctx.line(x,y-14,x,y+14,'fig-line'); ctx.plain(x,y+28,lab,{anchor:'center',cls:'fig-note'});
    }
    ctx.label(x0+90,y-26,'圆 / 椭圆：σ²=1-e²>0',{anchor:'center',cls:'fig-note'});
    ctx.label(x0+420,y-26,'双曲线：σ²=1-e²<0',{anchor:'center',cls:'fig-note'});
    ctx.plain(x0+400,y+50,'抛物线 e=1',{anchor:'center',cls:'fig-note'});
    ctx.label(70,36,'e²+σ²=1',{anchor:'start'});
  });
  writeFigure(path.join(OUT,'sigma-axis.html'),html);
}
// 4. Dandelin 双球（简化轴截面）
{
  const html=createFigure({id:'dandelin',viewBox:'0 0 660 460',caption:'图 4　Dandelin 双球的轴截面：两个内切圆分别与圆锥两侧及截面相切，切点 F₁、F₂ 为椭圆焦点。',alt:'圆锥轴截面上两个内切球与截面的切点给出椭圆焦点'},ctx=>{
    const ax=330, ay=35, tanA=Math.tan(30*D), sinA=0.5;
    // 圆锥两侧（轴截面；半顶角 30°）
    const yBot=445;
    ctx.line(ax,ay,ax-(yBot-ay)*tanA,yBot,'fig-curve');
    ctx.line(ax,ay,ax+(yBot-ay)*tanA,yBot,'fig-curve');
    // 轴（虚线）
    ctx.raw(`<line class="fig-axis" x1="${ax}" y1="${ay}" x2="${ax}" y2="${yBot}" stroke-dasharray="5 5" opacity=".55"/>`);
    // 截面：Y=H+sX（X=x-ax,Y=y-ay），与两侧相交
    const s=0.35, H=120;
    const norm=Math.hypot(1,s);
    const yL=H/(1+s*tanA), yR=H/(1-s*tanA);
    const xL=-yL*tanA, xR=yR*tanA;
    ctx.line(ax+xL-42, ay+H+s*(xL-42), ax+xR+42, ay+H+s*(xR+42), 'fig-chord');
    // 两个内切圆的圆心在轴上，距顶点 c，半径 r=c sin(alpha)，且与截面相切
    const c1=H/(1+sinA*norm), c2=H/(1-sinA*norm);
    const r1=c1*sinA, r2=c2*sinA;
    for (const [c,r] of [[c1,r1],[c2,r2]]) {
      ctx.raw(`<circle class="fig-aux" cx="${ax}" cy="${ay+c}" r="${r}" fill="none"/>`);
    }
    // 切点（两圆与截面的切点，即椭圆焦点）：垂足投影
    const foot=(c)=>{
      const val=H-c, X=-s*val/(1+s*s), Y=c+val/(1+s*s);
      return [ax+X, ay+Y];
    };
    const F1=foot(c1), F2=foot(c2);
    ctx.dot(F1[0],F1[1],'fig-dot-accent',3.8);
    ctx.dot(F2[0],F2[1],'fig-dot-accent',3.8);
    ctx.label(F1[0]-8,F1[1]-10,'F_1',{anchor:'end'});
    ctx.label(F2[0]+8,F2[1]+16,'F_2',{anchor:'start'});
    ctx.plain(ax,20,'圆锥顶点',{anchor:'center',cls:'fig-note'});
    ctx.plain(ax+xL-54, ay+H+s*(xL-54)+14,'截面',{anchor:'end',cls:'fig-note'});
    ctx.plain(ax+150, ay+c1-10,'Dandelin 球（轴截面圆）',{anchor:'start',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,'dandelin.html'),html);
}
// 5. 折纸
{
  const html=createFigure({id:'fold-ellipse',viewBox:'0 0 620 380',caption:'图 5　折纸构造：把圆内定点 F 折到圆周点 Q，折痕是 FQ 的垂直平分线，且与以 O、F 为焦点的椭圆相切。',alt:'圆内定点折到圆周所得折痕包络成椭圆'},ctx=>{
    const O=[320,190], R=150, OF=100;
    const F=[O[0]-OF,O[1]];
    const a=R/2, c=OF/2, b=Math.sqrt(a*a-c*c);
    const C=[(O[0]+F[0])/2,(O[1]+F[1])/2];
    ctx.raw(`<circle class="fig-curve" cx="${O[0]}" cy="${O[1]}" r="${R}" opacity=".35"/>`);
    ctx.ellipse(C[0],C[1],a,b,'fig-curve');
    // pick ellipse point X at theta=35deg (param)
    const th=35*D;
    const X=[C[0]+a*Math.cos(th), C[1]-b*Math.sin(th)];
    // tangent line at X using gradient (x/a^2, y/b^2)
    const nx=(X[0]-C[0])/(a*a), ny=(X[1]-C[1])/(b*b);
    const tdir=[-ny,nx]; const L=190;
    const T1=[X[0]+L*tdir[0],X[1]+L*tdir[1]], T2=[X[0]-L*tdir[0],X[1]-L*tdir[1]];
    ctx.line(T1[0],T1[1],T2[0],T2[1],'fig-chord');
    // reflect F across tangent to get Q
    const Q=reflectPoint(F,X,[X[0]+tdir[0],X[1]+tdir[1]]);
    ctx.line(O[0],O[1],Q[0],Q[1],'fig-aux');
    ctx.line(F[0],F[1],Q[0],Q[1],'fig-aux-accent');
    ctx.dot(O[0],O[1],'fig-dot'); ctx.dot(F[0],F[1],'fig-dot-accent',3.6); ctx.dot(X[0],X[1],'fig-dot-accent',3.6); ctx.dot(Q[0],Q[1],'fig-dot');
    ctx.label(O[0]+8,O[1]+14,'O',{anchor:'start'}); ctx.label(F[0]-8,F[1]+14,'F',{anchor:'end'});
    ctx.label(X[0]+8,X[1]-6,'X',{anchor:'start'}); ctx.label(Q[0]+8,Q[1]-6,'Q',{anchor:'start'});
    ctx.plain(430,330,'折痕 l',{anchor:'start',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,'fold-ellipse.html'),html);
}
// 6. 对合的三种实类型
{
  const html=createFigure({id:'fig-involution',viewBox:'0 0 720 260',caption:'图 6　过定点 P 的弦在圆锥曲线上诱导对合：P 在曲线内无实不动点，在曲线上退化，在曲线外有两个实不动点（切点）。',alt:'对合三种实类型示意'},ctx=>{
    const panel=(cx,cy,rx,ry,pos,lab)=>{
      ctx.ellipse(cx,cy,rx,ry,'fig-curve');
      const P=[cx,cy+pos];
      ctx.dot(P[0],P[1],'fig-dot-accent',3.4);
      ctx.label(P[0]+6,P[1]+12,'P',{anchor:'start'});
      // draw a chord through P
      const dir=[1,0.35]; const t=rx*0.85; const A=[cx-dir[0]*t,cy+pos-dir[1]*t], B=[cx+dir[0]*t,cy+pos+dir[1]*t];
      ctx.line(A[0],A[1],B[0],B[1],'fig-aux');
      ctx.dot(A[0],A[1],'fig-dot'); ctx.dot(B[0],B[1],'fig-dot');
      ctx.plain(cx,cy+ry+32,lab,{anchor:'center',cls:'fig-note'});
    };
    panel(130,120,80,55,15,'内：无实不动点');
    panel(360,120,80,55,55,'上：退化');
    panel(590,120,80,55,110,'外：两个实不动点');
  });
  writeFigure(path.join(OUT,'fig-involution.html'),html);
}
// 7. 弦参数 s,q
{
  const html=createFigure({id:'fig-chord-params',viewBox:'0 0 660 340',caption:'图 7　椭圆的一条弦由两个参数 s、q 决定：设 t₁,t₂ 为端点参数，s=t₁+t₂，q=t₁t₂，弦方程与弦长都可由 s、q 读出。',alt:'椭圆弦的两个参数 s q 与端点'},ctx=>{
    const c=[300,170], a=150, b=95;
    ctx.line(c[0]-a-20,c[1],c[0]+a+20,c[1],'fig-axis'); ctx.line(c[0],c[1]-b-15,c[0],c[1]+b+15,'fig-axis');
    ctx.ellipse(c[0],c[1],a,b,'fig-curve');
    const t1=0.8,t2=-0.7;
    const pt=t=>[c[0]+a*(1-t*t)/(1+t*t), c[1]-b*(2*t)/(1+t*t)];
    const A=pt(t1), B=pt(t2);
    ctx.line(A[0],A[1],B[0],B[1],'fig-chord');
    ctx.dot(A[0],A[1],'fig-dot'); ctx.dot(B[0],B[1],'fig-dot');
    ctx.label(A[0]+8,A[1]-6,'A(t_1)',{anchor:'start'}); ctx.label(B[0]-8,B[1]+10,'B(t_2)',{anchor:'end'});
    ctx.label(430,80,'s=t_1+t_2',{anchor:'start'}); ctx.label(430,104,'q=t_1t_2',{anchor:'start'});
    ctx.plain(210,305,'(1-q)X+sY=1+q（X=x/a，Y=y/b）',{anchor:'start',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,'fig-chord-params.html'),html);
}
// 8. 焦点弦倾斜角
{
  const html=createFigure({id:'fig-focal-angle',viewBox:'0 0 660 340',caption:'图 8　过焦点的弦 AB 的倾斜角 α：焦半径 r₁、r₂ 由极坐标 r=l/(1-e cos θ) 给出，倒数和为常数 2/l。',alt:'椭圆焦点弦与倾斜角'},ctx=>{
    const cx=330,cy=170,a=160,b=115,c=Math.sqrt(a*a-b*b),F=[cx+c,cy];
    ctx.line(cx-a-20,cy,cx+a+20,cy,'fig-axis'); ctx.line(cx,cy-b-15,cx,cy+b+15,'fig-axis');
    ctx.ellipse(cx,cy,a,b,'fig-curve');
    const alpha=35*D, k=Math.tan(alpha);
    // line through F: y-cy=k(x-Fx); param x; substitute ellipse
    const A=(1/(a*a))+ (k*k)/(b*b);
    const Bq=-2*(k*k*F[0] + (cy-k*F[0]-cy)*0)/(b*b); // compute properly below using y=cy+k(x-Fx)
    const C0=0;
    // use relative to center with y = k x + m, m= cy - k*F[0] in screen coords; better solve in screen normalized:
    // ellipse (x-cx)^2/a^2+(y-cy)^2/b^2=1; y=cy + k(x-Fx)
    const m = -k*(F[0]-cx);
    const qa=1/(a*a)+k*k/(b*b); const qb=-2*k*m/(b*b); const qc=m*m/(b*b)-1;
    const disc=qb*qb-4*qa*qc; const sq=Math.sqrt(Math.max(0,disc));
    const x1=(-qb-sq)/(2*qa), x2=(-qb+sq)/(2*qa);
    const A1=[cx+x1, cy+k*(x1-(F[0]-cx))], A2=[cx+x2, cy+k*(x2-(F[0]-cx))];
    // kind of coordinate confusion; ensure line passes F: use xrel=x-cx; if x1 chosen
    // simpler: compute with y = cy + k*(x - F[0]); so m = cy - k*F[0] - cy = -k*F[0]? relative y=cy+k*(x-Fx)
    // redo properly:
    const m2 = -k*F[0]; // screen y = k x + m2
    const y1=k*(cx+x1)+m2, y2=k*(cx+x2)+m2;
    const P1=[cx+x1,y1], P2=[cx+x2,y2];
    ctx.line(P1[0],P1[1],P2[0],P2[1],'fig-chord');
    ctx.dot(F[0],F[1],'fig-dot-accent',3.6); ctx.dot(P1[0],P1[1],'fig-dot'); ctx.dot(P2[0],P2[1],'fig-dot');
    ctx.label(F[0]+6,F[1]+14,'F',{anchor:'start'}); ctx.label(P1[0]+6,P1[1]-6,'A',{anchor:'start'}); ctx.label(P2[0]-6,P2[1]+12,'B',{anchor:'end'});
    ctx.plain(P2[0]+50,P2[1]-20,'α',{anchor:'center',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,'fig-focal-angle.html'),html);
}
// 9. 焦点三角形内切圆
{
  const html=createFigure({id:'focal-incircle',viewBox:'0 0 660 380',caption:'图 9　椭圆焦点三角形的内切圆：两条焦半径 r₁、r₂ 与焦距 2c 围成三角形，内心 I 到三边距离为 r。',alt:'焦点三角形内切圆'},ctx=>{
    const cx=330,cy=210,a=150,b=130,c=Math.sqrt(a*a-b*b);
    ctx.line(cx-a-20,cy,cx+a+20,cy,'fig-axis'); ctx.line(cx,cy-b-15,cx,cy+b+15,'fig-axis');
    ctx.ellipse(cx,cy,a,b,'fig-curve');
    const F1=[cx-c,cy], F2=[cx+c,cy];
    const th=105*D; const P=[cx+a*Math.cos(th), cy-b*Math.sin(th)];
    const r1=Math.hypot(P[0]-F1[0],P[1]-F1[1]), r2=Math.hypot(P[0]-F2[0],P[1]-F2[1]);
    const sum=r1+r2+2*c;
    const I=[(2*c*P[0]+r2*F1[0]+r1*F2[0])/sum,(2*c*P[1]+r2*F1[1]+r1*F2[1])/sum];
    const area=0.5*(2*c)*Math.abs(P[1]-cy); const rad=area/(sum/2);
    ctx.line(F1[0],F1[1],F2[0],F2[1],'fig-aux'); ctx.line(F1[0],F1[1],P[0],P[1],'fig-chord'); ctx.line(F2[0],F2[1],P[0],P[1],'fig-chord');
    ctx.raw(`<circle class="fig-curve" cx="${I[0]}" cy="${I[1]}" r="${rad}"/>`);
    ctx.dot(F1[0],F1[1],'fig-dot'); ctx.dot(F2[0],F2[1],'fig-dot'); ctx.dot(P[0],P[1],'fig-dot-accent',3.6); ctx.dot(I[0],I[1],'fig-dot-accent',3.4);
    ctx.label(F1[0]-6,F1[1]+14,'F_1',{anchor:'end'}); ctx.label(F2[0]+6,F2[1]+14,'F_2',{anchor:'start'});
    ctx.label(P[0]+8,P[1]-6,'P',{anchor:'start'}); ctx.label(I[0]+8,I[1]+12,'I',{anchor:'start'});
    ctx.label(I[0]+rad*0.7,I[1]-rad*0.7,'r',{anchor:'start'});
  });
  writeFigure(path.join(OUT,'focal-incircle.html'),html);
}
// 10/12. 极线与两切线
function drawTangents(id,caption,alt,showAngle){
  const html=createFigure({id,viewBox:'0 0 680 400',caption,alt},ctx=>{
    const cx=300,cy=200,a=150,b=95;
    ctx.line(cx-a-20,cy,cx+a+20,cy,'fig-axis'); ctx.line(cx,cy-b-15,cx,cy+b+15,'fig-axis');
    ctx.ellipse(cx,cy,a,b,'fig-curve');
    const P=[cx+a*1.65,cy-b*0.25];
    // polar: (x0-a?) use normalized coordinates X=x/a,Y=y/b; P normalized p=(P_x-cx)/a,(P_y-cy)/b
    const px=(P[0]-cx)/a, py=-(P[1]-cy)/b;
    const S=px*px+py*py;
    // line px X + py Y =1; intersect unit circle -> tangency params in normalized coords
    const d=1/Math.sqrt(S); const foot=[px/S,py/S]; const half=Math.sqrt(Math.max(0,1-d*d));
    const dir=[-py/Math.sqrt(S),px/Math.sqrt(S)];
    const U=[foot[0]+half*dir[0],foot[1]+half*dir[1]], V=[foot[0]-half*dir[0],foot[1]-half*dir[1]];
    const A=[cx+a*U[0],cy-b*U[1]], B=[cx+a*V[0],cy-b*V[1]];
    ctx.line(P[0],P[1],A[0],A[1],'fig-chord'); ctx.line(P[0],P[1],B[0],B[1],'fig-chord');
    ctx.line(A[0],A[1],B[0],B[1],'fig-aux-accent');
    ctx.dot(P[0],P[1],'fig-dot-accent',3.8); ctx.dot(A[0],A[1],'fig-dot'); ctx.dot(B[0],B[1],'fig-dot');
    ctx.label(P[0]+8,P[1]-6,'P',{anchor:'start'}); ctx.label(A[0]+6,A[1]-8,'A',{anchor:'start'}); ctx.label(B[0]-6,B[1]+12,'B',{anchor:'end'});
    ctx.plain((A[0]+B[0])/2+40,(A[1]+B[1])/2-14,'切点弦 AB = P 的极线',{anchor:'start',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,id+'.html'),html);
}
drawTangents('polar-line','图 10　外点 P 的两条切线与切点弦 AB：切点弦 AB 就是 P 的极线。','外点引椭圆两条切线切点弦为极线');
drawTangents('fig-two-tangents','图 12　过椭圆外一点 P 作两条切线，切点为 A、B：切点弦 AB 是 P 的极线，两切线夹角由斜率韦达读出。','过椭圆外一点作两切线');
// 11. 蒙日圆
{
  const html=createFigure({id:'fig-monge',viewBox:'0 0 660 380',caption:'图 11　蒙日圆：椭圆两条互相垂直切线的交点轨迹为 x²+y²=a²+b²。',alt:'椭圆与其蒙日圆及两条垂直切线'},ctx=>{
    const cx=330,cy=190,a=150,b=85,R=Math.sqrt(a*a+b*b);
    ctx.line(cx-R-20,cy,cx+R+20,cy,'fig-axis'); ctx.line(cx,cy-R-15,cx,cy+R+15,'fig-axis');
    ctx.raw(`<circle class="fig-aux-accent" cx="${cx}" cy="${cy}" r="${R}"/>`);
    ctx.ellipse(cx,cy,a,b,'fig-curve');
    const P=[cx+R*Math.cos(-35*D), cy-R*Math.sin(-35*D)];
    const px=(P[0]-cx)/a, py=-(P[1]-cy)/b; const S=px*px+py*py;
    const d=1/Math.sqrt(S), foot=[px/S,py/S], half=Math.sqrt(Math.max(0,1-d*d)), dir=[-py/Math.sqrt(S),px/Math.sqrt(S)];
    const U=[foot[0]+half*dir[0],foot[1]+half*dir[1]], V=[foot[0]-half*dir[0],foot[1]-half*dir[1]];
    const A=[cx+a*U[0],cy-b*U[1]], B=[cx+a*V[0],cy-b*V[1]];
    ctx.line(P[0],P[1],A[0],A[1],'fig-chord'); ctx.line(P[0],P[1],B[0],B[1],'fig-chord');
    ctx.dot(P[0],P[1],'fig-dot-accent',3.6); ctx.dot(A[0],A[1],'fig-dot'); ctx.dot(B[0],B[1],'fig-dot');
    ctx.label(P[0]+8,P[1]-6,'P',{anchor:'start'});
    ctx.plain(cx,340,'蒙日圆：x²+y²=a²+b²',{anchor:'center',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,'fig-monge.html'),html);
}
// 13. 调和分割
{
  const html=createFigure({id:'harmonic-division',viewBox:'0 0 720 190',caption:'图 13　调和分割：内分点 C 与外分点 D 满足 (A,B;C,D)=-1，即 AC/CB=AD/DB。',alt:'直线上四点的调和分割'},ctx=>{
    const y=100; ctx.line(60,y,660,y,'fig-line');
    const pts=[['D',90],['A',230],['C',340],['B',470],['M',560]];
    for(const [lab,x] of pts){
      ctx.line(x,y-12,x,y+12,'fig-line');
      ctx.dot(x,y,(lab==='C'||lab==='D')?'fig-dot-accent':'fig-dot',3.2);
      ctx.label(x,y+34,lab,{anchor:'center'});
    }
    ctx.plain(360,45,'(A,B;C,D)=-1',{anchor:'center'});
    ctx.plain(360,160,'AC/CB = AD/DB',{anchor:'center',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,'harmonic-division.html'),html);
}
// 14. 蝴蝶定理/极线
{
  const html=createFigure({id:'fig-butterfly',viewBox:'0 0 660 400',caption:'图 14　蝴蝶定理的配极形式：过 M 的两条弦 AB、CD，AC∩BD 与 AD∩BC 的连线是 M 的极线。',alt:'圆内两弦与对角点连线为极点极线'},ctx=>{
    const cx=310,cy=200,R=150,M=[cx+28,cy+12];
    ctx.raw(`<circle class="fig-curve" cx="${cx}" cy="${cy}" r="${R}"/>`);
    const interCircle=(ang)=>{
      const d=[Math.cos(ang),Math.sin(ang)];
      const oc=[M[0]-cx,M[1]-cy]; const B=2*dotp(oc,d); const C=dotp(oc,oc)-R*R; const disc=B*B-4*C; const sq=Math.sqrt(Math.max(0,disc));
      const t1=(-B+sq)/2,t2=(-B-sq)/2; return [[M[0]+t1*d[0],M[1]+t1*d[1]],[M[0]+t2*d[0],M[1]+t2*d[1]]];
    };
    const [A,B]=interCircle(-25*D); const [C,Dp]=interCircle(55*D);
    ctx.line(A[0],A[1],B[0],B[1],'fig-chord'); ctx.line(C[0],C[1],Dp[0],Dp[1],'fig-chord');
    const P=lineInter(A,C,B,Dp), Q=lineInter(A,Dp,B,C);
    if(P&&Q){ ctx.line(P[0],P[1],Q[0],Q[1],'fig-aux-accent'); }
    for(const [pt,lab] of [[A,'A'],[B,'B'],[C,'C'],[Dp,'D'],[M,'M']]){
      ctx.dot(pt[0],pt[1],'fig-dot',3.2); ctx.label(pt[0]+6,pt[1]-6,lab,{anchor:'start'});
    }
    if(P){ctx.dot(P[0],P[1],'fig-dot-accent',3.4);ctx.label(P[0]+6,P[1],'P',{anchor:'start'});}
    if(Q){ctx.dot(Q[0],Q[1],'fig-dot-accent',3.4);ctx.label(Q[0]+6,Q[1],'Q',{anchor:'start'});}
  });
  writeFigure(path.join(OUT,'fig-butterfly.html'),html);
}
// 15. 双曲线 uv=1
{
  const html=createFigure({id:'fig-hyperbola-uv',viewBox:'0 0 660 380',caption:'图 15　双曲线渐近坐标：u=x/a+y/b，v=x/a-y/b，把双曲线化为 uv=1；两渐近线变为坐标轴。',alt:'uv 坐标下双曲线化为反比例函数'},ctx=>{
    const cx=330,cy=190,s=65;
    ctx.line(cx-240,cy,cx+240,cy,'fig-axis'); ctx.line(cx,cy-165,cx,cy+165,'fig-axis');
    ctx.plain(cx+248,cy+18,'u',{anchor:'start'}); ctx.plain(cx-8,cy-172,'v',{anchor:'end'});
    // branch uv=1 upper-right: u from .4 to 4
    const branch=(sign)=>{
      const pts=[]; for(let i=0;i<=60;i++){ const u=0.35+(4.2-0.35)*i/60; const v=1/u; pts.push([cx+sign*u*s, cy-sign*v*s]); }
      return pts;
    };
    for(const sgn of [1,-1]){ const pts=branch(sgn); ctx.path(pts.map((p,i)=>`${i?'L':'M'}${f(p[0])} ${f(p[1])}`).join(' '),'fig-curve'); }
    ctx.dot(cx+s,cy-s,'fig-dot-accent',3.4); ctx.label(cx+s+8,cy-s-8,'(1,1)',{anchor:'start'});
    ctx.dot(cx-s,cy+s,'fig-dot-accent',3.4); ctx.label(cx-s-8,cy+s+8,'(-1,-1)',{anchor:'end'});
    ctx.plain(cx+120,cy-125,'uv=1',{anchor:'start'});
    ctx.plain(cx+170,cy+40,'u',{anchor:'start',cls:'fig-note'});
  });
  writeFigure(path.join(OUT,'fig-hyperbola-uv.html'),html);
}
