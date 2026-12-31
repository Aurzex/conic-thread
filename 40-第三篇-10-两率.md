# 10 串联：两率

> 本节处理先后使用张角型与中点型的串联问题。核心关系为 $k_1k_2=e^2-1$。

| 需要 | 查阅 |
|---|---|
| 串联题的结构 | 10.1 |
| 两个率与第三定义 | 10.2 |
| 三对直线中的 $e^2-1$ | 10.3 |
| $e$ 与斜率乘积的换算 | 10.4 |
| 例题与数值核对 | 例题、随讲例 |

---

## 10.1 串联：一条曲线上先后用两类工具

串联题通常这样出：一条曲线上有两条动弦，题面给一个斜率条件，再问弦的中点、轨迹或长度。

斜率条件限制的是弦，中点要求描述的是弦上的点。弦没有确定，中点也无从谈起。所以解题分两步：先定弦，再求中点。

**第一步**，用张角型把斜率条件化成弦的参数（$m,n$ 或 $\lambda$）。第一步结束后，弦的方程或所过的定点已经确定。

**第二步**，把这条弦交给中点型，算中点、轨迹或长度。

例如：

> 椭圆上一定点 $P$，两条弦 $PA,PB$ 满足 $k_{PA}k_{PB}=\lambda$，$AB$ 的中点为 $M$，求 $M$ 的轨迹。


---

## 10.2 两个率

本章反复使用两个量：$e$ 和 $k$。$e=c/a$ 由长度定义，刻画椭圆的扁平程度；$k$ 是直线的斜率，决定方向。第三定义建立两者的关系：

$$k_1k_2=e^2-1 .$$

叫“两率”，是因为两者都是比值：$e$ 是 $c$ 与 $a$ 之比，$k$ 是 $\Delta y$ 与 $\Delta x$ 之比。一个是长度比，一个是坐标差比。

1.0 的压缩给出这个等式。压缩把每条斜率乘以 $\sigma$，而 $e^2+\sigma^2=1$，所以

$$\sigma=\sqrt{1-e^2},\qquad e^2-1=-\sigma^2 .$$

$e$ 越接近 $1$，$\sigma$ 越小，斜率被压缩得越多，椭圆越扁。

---

## 10.3 同一个常数，三对直线

$e^2-1$ 在三类问题里出现，每次对应的两条直线不同。

| 出现处 | 是哪两条直线 | 问题类型 |
|---|---|---|
| 顶点弦 | $PA$ 与 $PB$（$A,B$ 为长轴两端，$P$ 在曲线上） | ② |
| 中点弦 | 弦 $AB$ 与中心到中点 $M$ 的连线 | ① |
| 共轭直径 | 两条共轭直径 | ① / ⑤ |

三处都用到了圆上的垂直关系：圆上两条垂直弦满足 $k_1k_2=-1$。压缩把每条斜率乘以 $\sigma$，乘积乘以 $\sigma^2$，得到 $e^2-1$。

顶点弦由第三定义得到，中点弦由点差法得到，共轭直径由压缩得到。三者用的都是 $k_1k_2=e^2-1$。

---

## 10.4 两率之间的换算

已知 $k_1k_2$ 为定值，求 $e$：

$$e=\sqrt{1+k_1k_2}.$$

椭圆时 $k_1k_2\in(-1,0)$，所以 $e\in(0,1)$；双曲线时 $k_1k_2>0$，所以 $e>1$。

已知 $e$ 和其中一条直线的斜率 $k$，另一条直线的斜率为

$$k'=\frac{e^2-1}{k}$$

这里的“配对”指与 $k$ 构成顶点弦的另一条弦、与弦共轭的直径，或与 $k$ 共轭的直径；具体是哪一条，要看题目给的是哪一组直线。

---

## 例题

### 例 10.1（由斜率积求离心率）`[基础]`

椭圆的两条共轭直径斜率之积为 $-\dfrac34$，求 $e$。

**解**

$$e=\sqrt{1-\frac34}=\frac12 .$$

### 例 10.2（由一斜率求另一斜率与点）`[中档]`

椭圆 $\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$，$A_1(-2,0)$、$A_2(2,0)$，$P$ 在椭圆上，且 $k_{PA_1}=\dfrac12$。求 $k_{PA_2}$ 与 $P$ 的坐标。

**解** 这里 $e^2-1=-\dfrac34$，故

$$k_{PA_2}=\frac{-\frac34}{\frac12}=-\frac32 .$$

再由两个斜率表示 $P$。设 $P(x,y)$，则

$$\frac{y}{x+2}=\frac12,\qquad \frac{y}{x-2}=-\frac32 .$$

两式相除消去 $y$：

$$\frac{x-2}{x+2}=-\frac13
\ \Longrightarrow\ 3(x-2)=-(x+2)
\ \Longrightarrow\ x=1 .$$

代回第一式得 $y=\dfrac32$。核对：$\dfrac14+\dfrac{9/4}{3}=\dfrac14+\dfrac34=1$，在椭圆上。

### 例 10.3（串联：先定弦，再求轨迹）`[中档]`

椭圆 $\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$，$P(2,0)$。过 $P$ 的两条弦满足 $k_{PA}k_{PB}=-\dfrac12$，设 $AB$ 的中点为 $M$。求 $M$ 的轨迹。

**解** 第一步（张角型）定弦。由 5.4 的 (5.1)，定点横坐标为

$$x_Q=a+\frac{2ab^2}{\lambda a^2-b^2}
=2+\frac{2\cdot2\cdot3}{\left(-\frac12\right)\cdot4-3}
=2-\frac{12}{5}=-\frac25 .$$

故弦 $AB$ 恒过 $Q\left(-\dfrac25,0\right)$。

第二步（中点型）求轨迹。$M$ 是过 $Q$ 的弦的中点，故

$$k_{QM}\cdot k_{OM}=e^2-1=-\frac34 .$$

即

$$\frac{y}{x+\frac25}\cdot\frac yx=-\frac34
\ \Longrightarrow\ 4y^2=-3x\left(x+\frac25\right).$$

配方：

$$3\left(x+\frac15\right)^2+4y^2=\frac{3}{25}
\ \Longrightarrow\ \frac{\left(x+\frac15\right)^2}{\frac{1}{25}}+\frac{y^2}{\frac{3}{100}}=1 .$$

轨迹是中心在 $\left(-\dfrac15,0\right)$、半轴为 $\dfrac15$ 与 $\dfrac{\sqrt3}{10}$ 的椭圆。

> 这题先用 $k_1k_2$ 求出 $AB$ 过的定点，再用 $e^2-1$ 求 $M$ 的轨迹。

### 例 10.4（双曲线情形）`[中档]`

双曲线 $\dfrac{x^2}{4}-\dfrac{y^2}{5}=1$ 的实轴两端为 $A_1(-2,0)$、$A_2(2,0)$，$P$ 在双曲线上，$k_{PA_1}=\dfrac12$。求 $k_{PA_2}$ 与 $P$ 的坐标。

**解** 此处 $e^2=1+\dfrac54=\dfrac94$，故 $e^2-1=\dfrac54>0$。由第三定义

$$k_{PA_2}=\frac{5/4}{1/2}=\frac52 .$$

再由两斜率表示 $P$：

$$\frac{y}{x+2}=\frac12,\qquad \frac{y}{x-2}=\frac52 .$$

两式相除：

$$\frac{x-2}{x+2}=\frac15
\ \Longrightarrow\ 5(x-2)=x+2
\ \Longrightarrow\ x=3 .$$

代回第一式得 $y=\dfrac52$。核对：$\dfrac94-\dfrac{25/4}{5}=\dfrac94-\dfrac54=1$，在双曲线上。

> 椭圆与双曲线的步骤相同，区别只在 $e^2-1$ 的符号：椭圆为负，双曲线为正。

---

## 随讲例：三处 $e^2-1$ 的数值核对

椭圆 $\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$，$e^2-1=-\dfrac34$。三处各有一次乘积：

**顶点弦**　取 $P\left(1,\dfrac32\right)$，$A_1(-2,0)$、$A_2(2,0)$。

$$k_{PA_1}=\frac{3/2}{3}=\frac12,\qquad k_{PA_2}=\frac{3/2}{-1}=-\frac32,\qquad \frac12\cdot\left(-\frac32\right)=-\frac34\ \checkmark$$

**中点弦**　取中点 $M(1,1)$。

$$k_{AB}=-\frac{3\cdot1}{4\cdot1}=-\frac34,\qquad k_{OM}=\frac11=1,\qquad -\frac34\cdot1=-\frac34\ \checkmark$$

**共轭直径**　取一条斜率为 $k$，另一条为 $\dfrac{-3/4}{k}$，乘积恒为 $-\dfrac34$ $\checkmark$

三次乘积都等于 $-\dfrac34$。

---

### 例 10.5（2020·新高考Ⅰ）`[压轴]`

已知椭圆 $C:\dfrac{x^2}{a^2}+\dfrac{y^2}{b^2}=1\ (a>b>0)$ 的离心率为 $\dfrac{\sqrt2}{2}$，且过点 $A(2,1)$。

（1）求 $C$ 的方程；

（2）点 $M,N$ 在 $C$ 上，且 $AM\perp AN$，$AD\perp MN$，$D$ 为垂足。证明：存在定点 $Q$，使得 $\lvert DQ\rvert$ 为定值。

（1）
由 $e^2=\dfrac12$ 得 $a^2=2b^2$。代入 $A(2,1)$：

$$\frac{4}{2b^2}+\frac{1}{b^2}=1\ \Longrightarrow\ \frac{3}{b^2}=1\ \Longrightarrow\ b^2=3,\quad a^2=6 .$$

故 $C:\dfrac{x^2}{6}+\dfrac{y^2}{3}=1$。

（2）第一步：把"垂直"改写成斜率积

$AM\perp AN$ 即 $k_{AM}k_{AN}=-1$。这是张角型的定值情形，取 $\lambda=-1$。

以 $A(2,1)$ 为原点齐次化：

$$\frac{(x+2)^2}{6}+\frac{(y+1)^2}{3}=1
\ \Longrightarrow\ \frac{x^2}{6}+\frac{y^2}{3}+\frac{2x}{3}+\frac{2y}{3}=0 .$$

设弦 $MN:mx+ny=1$，则

$$\frac{x^2}{6}+\frac{y^2}{3}+\left(\frac{2x}{3}+\frac{2y}{3}\right)(mx+ny)=0 .$$

除以 $x^2$ 并令 $k=\dfrac yx$，由定理 5.1（此处 $a^2=6$，$b^2=3$，$x_0=2$，$y_0=1$）

$$k_{AM}k_{AN}=\frac{3\left(1+4m\right)}{6\left(1+2n\right)}=\frac{1+4m}{2\left(1+2n\right)} .$$

令其等于 $-1$：

$$1+4m=-2-4n\ \Longrightarrow\ m+n=-\frac34 .$$

**第二步**：弦 $MN$ 过定点

直线 $mx+ny=1$ 的系数满足 $m+n=-\dfrac34$。要找一个被所有这样的直线经过的点 $(x,y)$，即要求

$$mx+ny=1\quad\text{对一切}\ m+n=-\frac34\ \text{成立}.$$

取 $m=1$、$n=-\dfrac74$ 与 $m=-\dfrac74$、$n=1$ 两种情形联立，解得

$$x=y=-\frac43 .$$

故 $MN$ 恒过定点 $Q_0\left(-\dfrac43,-\dfrac43\right)$。

**第三步**：把垂足问题转化为圆上的点

因为 $MN$ 过 $Q_0$，而 $AD\perp MN$，所以 $\angle ADQ_0=90^\circ$，即 $D$ 落在以 $AQ_0$ 为直径的圆上。

于是取 $AQ_0$ 的中点

$$Q\left(\frac{2-\frac43}{2},\ \frac{1-\frac43}{2}\right)=\left(\frac13,\ -\frac16\right),$$

则

$$\lvert DQ\rvert=\frac12\lvert AQ_0\rvert
=\frac12\sqrt{\left(2+\frac43\right)^2+\left(1+\frac43\right)^2}
=\frac12\sqrt{\frac{100}{9}+\frac{49}{9}}=\frac{\sqrt{149}}{6} .$$

$Q$ 是定点，$\lvert DQ\rvert$ 是定值，命题得证。

> 这题先把 $AM\perp AN$ 转成 $k_{AM}k_{AN}=-1$，用齐次化求出 $MN$ 过的定点；再利用这个定点，把垂足 $D$ 放到以 $AQ_0$ 为直径的圆上。

### 例 10.6（$OA\perp OB$ 的两个定值）`[压轴]`

已知椭圆 $C:\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$，直线 $l$ 与 $C$ 交于 $A,B$ 两点，且 $OA\perp OB$。

（1）证明：$\dfrac{1}{\lvert OA\rvert^2}+\dfrac{1}{\lvert OB\rvert^2}$ 为定值；

（2）求 $\triangle OAB$ 面积的取值范围。

（1） 设 $OA$ 与 $x$ 轴正方向的夹角为 $\theta$，则 $A$ 在射线 $(\cos\theta,\sin\theta)$ 上。

把射线代入椭圆 $\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$：设 $A=t(\cos\theta,\sin\theta)$，则

$$\frac{t^2\cos^2\theta}{4}+\frac{t^2\sin^2\theta}{3}=1
\ \Longrightarrow\ \frac{1}{\lvert OA\rvert^2}=\frac{1}{t^2}=\frac{\cos^2\theta}{4}+\frac{\sin^2\theta}{3} .$$

$OB\perp OA$，故 $OB$ 的方向角为 $\theta+\dfrac{\pi}{2}$，同理

$$\frac{1}{\lvert OB\rvert^2}=\frac{\sin^2\theta}{4}+\frac{\cos^2\theta}{3} .$$

两式相加：

$$\frac{1}{\lvert OA\rvert^2}+\frac{1}{\lvert OB\rvert^2}
=\left(\frac14+\frac13\right)\left(\cos^2\theta+\sin^2\theta\right)=\frac{7}{12} .$$

为定值。$\blacksquare$

（2） 记 $u=\lvert OA\rvert$，$v=\lvert OB\rvert$。由（1），$\dfrac{1}{u^2}+\dfrac{1}{v^2}=\dfrac{7}{12}$。

面积 $S=\dfrac12 uv$。由均值不等式

$$\frac{1}{u^2}+\frac{1}{v^2}\ \ge\ \frac{2}{uv}
\ \Longrightarrow\ uv\ \ge\ \frac{2}{7/12}=\frac{24}{7},$$

等号在 $u=v$ 时成立。故

$$S\ \ge\ \frac12\cdot\frac{24}{7}=\frac{12}{7} .$$

最大值：$u$ 的取值范围可由（1）看出。$\dfrac{1}{u^2}$ 在 $\theta=0$ 时等于 $\dfrac14$（即 $u=2$），在 $\theta=\dfrac{\pi}{2}$ 时等于 $\dfrac13$（即 $u=\sqrt3$），故 $u\in\left[\sqrt3,2\right]$，$v$ 同理。$uv$ 在端点 $u=2$、$v=\sqrt3$ 处取得最大值

$$uv=2\sqrt3\ \Longrightarrow\ S=\sqrt3 .$$

所以

$$S\in\left[\frac{12}{7},\ \sqrt3\right] .$$

> 由（1）还可以得到 $O$ 到 $AB$ 的距离。因为 $\triangle OAB$ 在 $O$ 处是直角，斜边上的高 $d$ 满足 $\dfrac{1}{d^2}=\dfrac{1}{u^2}+\dfrac{1}{v^2}$，所以 $d$ 也是定值
> $$d=\frac{ab}{\sqrt{a^2+b^2}}=\frac{2\sqrt3}{\sqrt7} .$$
> 即这样的弦始终与定圆 $x^2+y^2=\dfrac{12}{7}$ 相切。

**L 模型公式表**　把例 10.6 的做法一般化：设 $A,B$ 在曲线上，$O$ 为中心，$OA\perp OB$，$d$ 为 $O$ 到 $AB$ 的距离，$D$ 为垂足。

| 量 | 椭圆 $\dfrac{x^2}{a^2}+\dfrac{y^2}{b^2}=1$ | 双曲线 $\dfrac{x^2}{a^2}-\dfrac{y^2}{b^2}=1$ |
|---|---|---|
| $\dfrac{1}{\lvert OA\rvert^2}+\dfrac{1}{\lvert OB\rvert^2}$ | $\dfrac{1}{a^2}+\dfrac{1}{b^2}$ | $\dfrac{1}{a^2}-\dfrac{1}{b^2}$ |
| $d$ | $\dfrac{ab}{\sqrt{a^2+b^2}}$ | $\dfrac{ab}{\sqrt{\lvert a^2-b^2\rvert}}$ |
| 垂足 $D$ 的轨迹 | $x^2+y^2=\dfrac{a^2b^2}{a^2+b^2}$ | $x^2+y^2=\dfrac{a^2b^2}{\lvert a^2-b^2\rvert}$ |
| $\triangle OAB$ 面积 | $\left[\dfrac{a^2b^2}{a^2+b^2},\ \dfrac{ab}{2}\right]$ | $\ge\dfrac{a^2b^2}{\lvert a^2-b^2\rvert}$ |

双曲线情形要求 $b>a$ 且交点存在，$a^2-b^2$ 必须加绝对值。推导和例 10.6 一样：设 $OA$ 的方向角为 $\theta$，把 $A,B$ 分别写成射线上的点，代入曲线得 $\lvert OA\rvert^{-2}$、$\lvert OB\rvert^{-2}$，相加即可；$d=\dfrac{\lvert OA\rvert\lvert OB\rvert}{\lvert AB\rvert}$ 再由勾股定理得到。

### 例 10.7（以 $MN$ 为直径的圆过定点）`[压轴]`

椭圆 $C:\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$ 的左、右顶点分别为 $A_1(-2,0)$、$A_2(2,0)$，点 $P$ 在 $C$ 上且异于两顶点。直线 $A_1P$、$A_2P$ 分别与直线 $x=4$ 交于 $M,N$。

（1）证明：以 $MN$ 为直径的圆恒过定点；

（2）求出该定点坐标，并说明它与 $C$ 的焦点有何关系。

先算 $M,N$ 的纵坐标

设 $P(x_0,y_0)$，则 $\dfrac{x_0^2}{4}+\dfrac{y_0^2}{3}=1$，即

$$3x_0^2+4y_0^2=12 . \tag{10.1}$$

直线 $A_1P$ 过 $(-2,0)$ 与 $P$。写成参数形式 $(-2,0)+t(x_0+2,y_0)$，令横坐标为 $4$：

$$-2+t(x_0+2)=4\ \Longrightarrow\ t=\frac{6}{x_0+2},\qquad y_M=\frac{6y_0}{x_0+2} .$$

同样，直线 $A_2P$ 过 $(2,0)$，令横坐标为 $4$：

$$2+s(x_0-2)=4\ \Longrightarrow\ s=\frac{2}{x_0-2},\qquad y_N=\frac{2y_0}{x_0-2} .$$

圆方程

以 $MN$ 为直径的圆，圆心 $\left(4,\dfrac{y_M+y_N}{2}\right)$，半径 $\dfrac{\lvert y_M-y_N\rvert}{2}$。展开得

$$(x-4)^2+y^2-\left(y_M+y_N\right)y+y_My_N=0 . \tag{10.2}$$

算两个对称量

$$y_My_N=\frac{12y_0^2}{(x_0+2)(x_0-2)}=\frac{12y_0^2}{x_0^2-4} .$$

由 (10.1)，$y_0^2=\dfrac{12-3x_0^2}{4}=-\dfrac{3\left(x_0^2-4\right)}{4}$，故

$$y_My_N=\frac{12}{x_0^2-4}\cdot\left(-\frac{3\left(x_0^2-4\right)}{4}\right)=-9 .$$

这个结果与 $P$ 无关。

找定点

(10.2) 中，$-9$ 是常数，而 $y_M+y_N$ 随 $P$ 变化。要让某个点 $(x,y)$ 对所有 $P$ 都满足圆方程，含 $y_M+y_N$ 的项系数必须为零，故 $y=0$。代回：

$$(x-4)^2-9=0\ \Longrightarrow\ x=1\ \text{或}\ x=7 .$$

所以圆恒过 $(1,0)$ 与 $(7,0)$ 两点。（第（1）问得证。）

（2） 定点为 $\boxed{(1,0)}$ 与 $(7,0)$。其中 $(1,0)$ 是 $C$ 的右焦点 $F$，因为 $a^2=4$，$b^2=3$，$c=1$。

> 这题有两个计算：$y_My_N=-9$ 与 $P$ 无关；圆方程中只有 $y_M+y_N$ 含参数，令其系数为零，得到定点。

## 习题

### A 组

10.1 椭圆的两条共轭直径斜率之积为 $-\dfrac{9}{16}$，求 $e$。

10.2 椭圆 $\dfrac{x^2}{9}+\dfrac{y^2}{5}=1$，$A_1,A_2$ 为长轴两端，$P$ 在椭圆上，$k_{PA_1}=-1$，求 $k_{PA_2}$ 与 $P$ 的坐标。

10.3 双曲线 $\dfrac{x^2}{4}-\dfrac{y^2}{5}=1$ 的实轴两端为 $A_1,A_2$，$P$ 在双曲线上，$k_{PA_1}=\dfrac12$，求 $k_{PA_2}$。

---

### B 组

10.4 椭圆 $\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$，$P(0,\sqrt3)$，过 $P$ 的两弦满足 $k_{PA}k_{PB}=-1$，求 $AB$ 的中点轨迹。

10.5 椭圆 $\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$。

（1）求长轴两端对椭圆上点 $P$ 的斜率积；

（2）求一组共轭直径的斜率积；

（3）$P\left(1,\dfrac32\right)$，过 $P$ 的两弦 $PA,PB$ 满足 $k_{PA}k_{PB}=-\dfrac34$，求 $AB$ 过的定点；

（4）比较三处"$e^2-1$"对应的"两条直线"分别是什么。

---

### C 组

10.6（2023·全国乙）
已知椭圆 $C$ 的离心率为 $\dfrac{\sqrt5}{3}$，点 $A(-2,0)$ 在 $C$ 上。

（1）求 $C$ 的方程；

（2）过点 $(-2,3)$ 的直线交 $C$ 于 $P,Q$ 两点，直线 $AP,AQ$ 与 $y$ 轴的交点分别为 $M,N$，证明：线段 $MN$ 的中点为定点。

> 解题要点：$M,N$ 在 $y$ 轴上，纵坐标分别为 $2k_{AP}$、$2k_{AQ}$（因 $A(-2,0)$，横坐标从 $-2$ 到 $0$ 相差 $2$）。因此“$MN$ 的中点为定点”等价于“$k_{AP}+k_{AQ}$ 为定值”，问题转化为求两斜率之和，用 5.3 的齐次化处理。

10.7（解析几何与数列的交汇）
抛物线 $C:y^2=4x$ 的焦点为 $F$。过 $F$ 作斜率不为 $0$ 的直线 $l_n$，斜率为 $k_n$，交 $C$ 于 $A_n,B_n$，$M_n$ 为 $A_nB_n$ 的中点。已知 $\{k_n\}$ 是公比为 $q$ 的等比数列，$k_1=1$。

（1）求 $M_n$ 的纵坐标 $y_n$ 关于 $k_n$ 的表达式，并证明 $\{y_n\}$ 为等比数列；

（2）当 $q=2$ 时，求 $\triangle OA_1B_1$ 的面积，以及 $M_1,\dots,M_n$ 到准线的距离之和；

（3）当 $q=2$ 时，探究是否存在正整数 $n$ 使 $M_n$ 在直线 $x+y=3$ 上。

> 解题要点：过焦点的弦，其中点坐标为 $\left(1+\dfrac{2}{k^2},\ \dfrac2k\right)$，两坐标均为 $k$ 的幂，才能与等比数列衔接。若用韦达后不化简到这一步，无法得到等比关系。
>
> 第（3）问的答案是否定的：代入得 $k^2-k-1=0$，$k=\dfrac{1\pm\sqrt5}{2}$，而 $k_n=2^{n-1}$ 是整数幂。判断的依据是：$2^{n-1}$ 是有理数，而 $\dfrac{1+\sqrt5}{2}$ 是无理数。

## 小结

| 问题 | 回答 | 位置 |
|---|---|---|
| 串联怎么做 | 先定弦，再求中点 | 10.1 |
| 两个率的关系 | $k_1k_2=e^2-1=-\sigma^2$ | 10.2 |
| 三处 $e^2-1$ | 顶点弦、中点弦、共轭直径 | 10.3 |
| 由积求 $e$ | $e=\sqrt{1+k_1k_2}$ | 10.4 |
