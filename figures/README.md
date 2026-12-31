# 插图

本书插图由 `tools/figures/` 下的代码生成，输出为 `figures/<id>.html` 片段（内联 SVG + KaTeX 标签 + 图注），构建时通过正文中的

```
::: figure <id>
:::
```

内联进 `build/book.html`，再由 puppeteer 打印 PDF。颜色走 `build/book.css` 的 CSS 变量（forest-ink 主题），不在图中写死色值。

- `tools/figures/engine.mjs`：图元、标签、`<figure>` 输出；
- `tools/figures/sample-ch5.mjs`：第 5 章图 5-1～5-3；
- `tools/figures/book-figs.mjs`：全书其余 15 张图（流程、压缩、σ 轴、Dandelin、折纸、对合三类型、弦参数、焦点弦、内切圆、极线、蒙日圆、两切线、调和分割、蝴蝶、uv 坐标）；
- `python3 tools/check_figures.py --require-all-html`：检查引用、文件、图注/aria 与硬编码颜色。

重建示例：

```bash
cd /home/aurzex/项目/圆锥曲线教程
node tools/figures/sample-ch5.mjs
node tools/figures/book-figs.mjs
cd build && PUPPETEER_CACHE_DIR="$PWD/.puppeteer" node build.mjs
```
