# 插图

几何图由 `tools/figures.mjs` 按方程计算坐标生成，不手描关键点。

```bash
node tools/figures.mjs                  # 重新生成 figures/*.svg
rsvg-convert -w 900 figures/xxx.svg -o build/xxx.png   # 预览
```

- 输出必须是 `figures/*.svg`，`build/build.mjs` 会把它内联进 PDF。
- 沿用 `currentColor` 与现有 CSS 类，保证深浅色和打印都正常。
- 图上只放字母、必要公式和一句说明；长解释写在正文。
- 新增图先在这里生成、预览，再写进章节；未放入章节的原型图不计入 README 的“书中插图”数。
