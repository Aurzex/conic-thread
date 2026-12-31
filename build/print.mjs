import puppeteer from 'puppeteer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const src = 'file://' + path.join(__dirname, 'book.html');
const out = path.join(ROOT, '圆锥曲线教程.pdf');

const browser = await puppeteer.launch({
  timeout: 180000,
  protocolTimeout: 900000,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files',
         '--disable-gpu', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 1600 });

console.log('加载 HTML …');
await page.goto(src, { waitUntil: 'networkidle0', timeout: 180000 });

// 等字体与 KaTeX 就绪
await page.evaluate(async () => {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
});
await new Promise(r => setTimeout(r, 1500));

console.log('开始打印 PDF …');
await page.pdf({
  path: out,
  timeout: 900000,
  format: 'A4',
  printBackground: true,
  outline: true,
  displayHeaderFooter: true,
  headerTemplate: '<div></div>',
  footerTemplate: `<div style="width:100%;font-size:7pt;color:#5d665d;
      padding:0 18mm;display:flex;justify-content:space-between;
      font-family:'Noto Sans CJK SC',sans-serif;letter-spacing:.04em;">
      <span>圆锥曲线教程</span>
      <span class="pageNumber"></span>
    </div>`,
  margin: { top: '16mm', bottom: '18mm', left: '18mm', right: '18mm' },
});

await browser.close();
const st = fs.statSync(out);
console.log(`PDF 完成: ${out}`);
console.log(`大小: ${(st.size / 1024 / 1024).toFixed(2)} MB`);
