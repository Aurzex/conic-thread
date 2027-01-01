#!/usr/bin/env node
// 一键构建：HTML → PDF（第一遍）→ 回填目录页码 → 页码有变化时再跑第二遍。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);

if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`用法: node make.mjs [--fresh]

两遍构建整本书：
  1. node build.mjs     生成 build/book.html（自动复用 KaTeX 缓存）
  2. node print.mjs     打印第一遍 PDF（自动复用分块与叠加层缓存）
  3. python3 ../tools/toc_pages.py  根据 PDF 书签回填目录页码
  4. 页码有变化时，重跑 1–2 生成最终 PDF

  --fresh  忽略 KaTeX 缓存、分块缓存与叠加层缓存

依赖: node, python3, qpdf, gs（Chromium 路径已自动定位到 build/.puppeteer）`);
  process.exit(0);
}
for (const a of argv) {
  if (a !== '--fresh') {
    console.error(`未知参数: ${a}（可用: --fresh, --help）`);
    process.exit(1);
  }
}
const FRESH = argv.includes('--fresh');
const PYTHON = process.env.PYTHON || 'python3';

function step(label, cmd, args) {
  console.log(`\n▶ ${label}`);
  const t0 = performance.now();
  const r = spawnSync(cmd, args, { cwd: __dirname, stdio: 'inherit' });
  if (r.error) {
    console.error(`✗ ${label} 失败: ${r.error.message}`);
    process.exit(1);
  }
  if (r.status !== 0) {
    console.error(`✗ ${label} 失败（退出码 ${r.status}）`);
    process.exit(r.status ?? 1);
  }
  return (performance.now() - t0) / 1000;
}

const tocPagesPath = path.join(__dirname, 'toc-pages.json');
const readTocPages = () => (fs.existsSync(tocPagesPath) ? fs.readFileSync(tocPagesPath, 'utf8') : '');

const buildArgs = FRESH ? ['build.mjs', '--no-cache'] : ['build.mjs'];
const printArgs = FRESH ? ['print.mjs', '--fresh'] : ['print.mjs'];
const timings = [];
const before = readTocPages();

timings.push(['生成 HTML（第一遍）', step('生成 HTML（第一遍）', process.execPath, buildArgs)]);
timings.push(['打印 PDF（第一遍）', step('打印 PDF（第一遍）', process.execPath, printArgs)]);
timings.push(['回填目录页码', step('回填目录页码', PYTHON, [path.join(ROOT, 'tools', 'toc_pages.py')])]);

if (readTocPages() !== before) {
  timings.push(['生成 HTML（回填页码）', step('生成 HTML（回填页码）', process.execPath, buildArgs)]);
  timings.push(['打印 PDF（最终）', step('打印 PDF（最终）', process.execPath, printArgs)]);
  console.log('\n目录页码已更新，完成两遍构建。');
} else {
  console.log('\n目录页码未变化，跳过第二遍构建。');
}

const total = timings.reduce((sum, [, t]) => sum + t, 0);
console.log('\n—— 构建完成 ——');
for (const [label, t] of timings) {
  console.log(`  ${label.padEnd(18, '　')} ${t.toFixed(1)}s`);
}
console.log(`  合计 ${total.toFixed(1)}s`);
