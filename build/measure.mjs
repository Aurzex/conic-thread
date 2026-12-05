import puppeteer from 'puppeteer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const browser = await puppeteer.launch({ args:['--no-sandbox','--allow-file-access-from-files'], protocolTimeout:600000 });
const page = await browser.newPage();
await page.goto('file://' + path.join(__dirname, 'book.html'), { waitUntil:'networkidle0', timeout:180000 });
await page.emulateMediaType('print');
const m = await page.evaluate(() => {
  const px_per_mm = 96/25.4;
  const pageH = (297-24)*px_per_mm;           // 可打印高度
  const sections = [...document.querySelectorAll('section.doc')];
  const rows = sections.map(s => ({ src: s.dataset.src, h: s.getBoundingClientRect().height }));
  const total = rows.reduce((a,r)=>a+r.h,0);
  // 统计各类块
  const cnt = {
    mathBlock: document.querySelectorAll('.math-block').length,
    table: document.querySelectorAll('table').length,
    h1: document.querySelectorAll('h1').length,
    img: document.querySelectorAll('img').length,
  };
  return { pageH: Math.round(pageH), total: Math.round(total), est: Math.ceil(total/pageH), cnt, rows: rows.length };
});
console.log('可打印高度(px):', m.pageH);
console.log('内容总高度(px):', m.total);
console.log('理论最少页数:', m.est);
console.log('块统计:', JSON.stringify(m.cnt));
await browser.close();
