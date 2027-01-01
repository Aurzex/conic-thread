# 构建说明

把项目根目录的 Markdown 合成为 `圆锥曲线教程.pdf` 与自包含的 `book.html`。

## 依赖

- `markdown-it` + `markdown-it-anchor` —— Markdown 解析
- `katex` —— 公式渲染
- `puppeteer` —— 自带 Chromium（`build/.puppeteer/`，脚本自动定位，无需设 `PUPPETEER_CACHE_DIR`）
- 系统命令：`qpdf`、`gs`、`python3`（`pdftotext` 仅作目录页码兜底）

删掉 `build/.puppeteer/`（约 413 MB）和 `build/.npm-cache/`（约 25 MB）可以省空间，但下次构建需重新下载。

## 重新生成

```bash
cd build
node make.mjs          # 一键：HTML → PDF → 目录页码 → 必要时第二遍
node make.mjs --fresh  # 忽略 KaTeX / 分块 / 叠加层缓存
```

分步：

```bash
node build.mjs                  # 生成 book.html（KaTeX 缓存 build/.cache/katex.json）
node print.mjs                  # 生成 ../圆锥曲线教程.pdf（分块缓存 build/.chunks/）
python3 ../tools/toc_pages.py   # 从 PDF 书签回填 build/toc-pages.json
```

`print.mjs` 的缓存：
- `book.html` 未变且输出 PDF 存在时整本跳过；
- 总页数不变时，页码 / 纸色 / 页脚叠加层直接复用缓存；
- 合并、加纸色、叠页脚与页码由单次 `qpdf --empty --pages … --underlay … -- --overlay … -- --overlay … --` 完成；
- 书签注入先用 `qpdf --show-object=trailer` 取 `/Root`，再按需读 catalog/pages JSON，最后 `--update-from-json` 写回。

## 脚本说明

| 文件 | 作用 |
|---|---|
| `make.mjs` | 一键两遍构建：build → print → toc_pages → 页码变化时重跑 build/print；`--fresh` 忽略缓存 |
| `build.mjs` | 合并根目录 31 个章节 Markdown，KaTeX 渲染（`--no-cache` 可禁用缓存），内联 SVG，生成目录与 `book.html` |
| `print.mjs` | Chromium 分块打印（每块自带书签），qpdf 合并，叠加纸色 / 页脚 / 全局页码并重注入书签；`--fresh` 忽略缓存 |
| `browser.mjs` | 统一启动 Chromium，自动使用 `build/.puppeteer/` |
| `katex.mjs` | KaTeX 渲染 + 磁盘缓存（`build/.cache/katex.json`，按 katex 版本与行内/行间模式失效） |
| `build_sample.mjs` | 生成六主题版式样章：`--list`、`--theme <id\|中文\|英文>`（逗号多选）、`--all`、`--jobs N`（默认 1，本机内存有限时并发会互相拖慢） |
| `sample-themes.mjs` | 主题定义（`THEMES` / `STYLES` / `resolveTheme` / `listThemes`） |
| `measure.mjs` | 按当前打印参数（A4、16/18/18mm、scale 2/3）估算版心与理论最少页数 |
| `probe.mjs` | 调试用：检查插图加载状态与尺寸 |
| `book.css` | forest-ink 主题样式 |
| `toc.json` / `toc-pages.json` | 目录标题与回填页码 |

## 收录范围

`build.mjs` 收录根目录 `00-`、`09…65-` 共 31 个章节文件，排除：

- `01-`、`02-` —— 设计文档（体系、审计）
- `9x-`、`99x-` —— 校验记录与归档大纲
- `README.md`

## 实现要点

1. **KaTeX 用 `output: 'html'`**，避免 MathML 让 HTML 体积翻倍。
2. **`page.pdf()` 需要长超时**：`print.mjs` / `build_sample.mjs` 设 `protocolTimeout` 与 `timeout` 为 900 秒。
3. **目录页码读 PDF 书签**：`qpdf --json=2 --json-key=outlines` 毫秒级，也避免正文提到篇名造成误判；Chromium 会把部分 h1 书签标题重复两遍，`toc_pages.py` 已兼容。
4. **叠加层缓存**：页码 / 纸色 / 页脚只依赖总页数与颜色，缓存在 `build/.chunks/overlay/`。
