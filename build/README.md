# 构建说明

把项目根目录的 Markdown 合成为 PDF 与自包含 HTML。

## 依赖（已安装）

- `markdown-it` + `markdown-it-anchor` —— Markdown 解析
- `katex` —— 公式渲染
- `puppeteer` —— 自带 Chromium，用于打印 PDF

Chromium 装在 `build/.puppeteer/`（约 413 MB），npm 缓存装在 `build/.npm-cache/`（约 25 MB）。
删掉这两个目录可以省空间，但下次构建需要重新下载。

## 重新生成

```bash
cd build
export PUPPETEER_CACHE_DIR="$PWD/.puppeteer"

node build.mjs     # 生成 book.html（自包含，图片内联为 data URI）
node print.mjs     # 打印 ../圆锥曲线教程.pdf
```

## 脚本说明

| 文件 | 作用 |
|---|---|
| `build.mjs` | 按文件名顺序合并 30 个章节文件；自定义 `$...$` / `$$...$$` 数学规则交给 KaTeX；SVG 内联为 data URI；生成目录与 A4 样式 |
| `print.mjs` | puppeteer 加载 `book.html`，A4 打印，页脚带页码 |
| `probe.mjs` | 调试用：检查 10 张图的加载状态与尺寸 |

## 收录范围

`build.mjs` 收录 `00-`、`09…56-` 共 30 个文件，排除：

- `01-`、`02-` —— 设计文档（体系、审计）
- `9x-`、`99x-` —— 校验记录与归档大纲

## 排版参数（紧凑版，77 页）

| 项 | 值 |
|---|---|
| 正文字号 / 行距 | 7.55pt / 1.31 |
| 页边距 | 11mm 11mm 13mm |
| 表格 | 7.0pt，内边距 0.7mm |
| 图片 | 最大高度 60mm |
| 章节分页 | **不强制**（30 个文件连排，省下约 12 页）|

要在"好看"与"页数"之间重新取舍，改 `build.mjs` 里 `<style>` 的这几项即可。

实测：10.5pt / 1.75 / 强制分页 → 172 页；8.4pt → 91 页；7.7pt → 84 页；7.55pt + 压行距 → **77 页**。

## 三个坑

1. **KaTeX 默认输出 `htmlAndMathml`**，体积翻倍。已改为 `output: 'html'`。
2. **`page.pdf()` 默认协议超时 30 秒**，这个体量会超时。已在 `print.mjs` 里设 `protocolTimeout` 与 `timeout` 为 900 秒。
3. **`page-break-before: always` 很贵**：30 个章节各起新页，平均每章浪费半页。去掉后立即省下十几页，比压字号划算得多。

## 页数是怎么定下来的

不要凭感觉调字号。先用 `measure.mjs` 量：

```bash
node measure.mjs
# 可打印高度(px): 1032
# 内容总高度(px): 81384
# 理论最少页数: 79
```

**理论最少页数**就是把所有内容无间隙堆起来所需的页数。实际页数减它，就是被分页规则浪费掉的部分。只有当理论值超过目标时，才需要动字号；否则先动间距与分页。
