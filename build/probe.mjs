import puppeteer from 'puppeteer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const browser = await puppeteer.launch({ args:['--no-sandbox','--allow-file-access-from-files'] });
const page = await browser.newPage();
await page.goto('file://' + path.join(__dirname, 'book.html'), { waitUntil:'networkidle0', timeout:120000 });
const info = await page.evaluate(() => {
  const imgs = [...document.querySelectorAll('img')];
  return imgs.map((im,i) => {
    const r = im.getBoundingClientRect();
    return { i, complete: im.complete, nw: im.naturalWidth, nh: im.naturalHeight,
             w: Math.round(r.width), h: Math.round(r.height),
             src: im.getAttribute('src').slice(0,30) };
  });
});
console.log('img 总数:', info.length);
for (const x of info) console.log(JSON.stringify(x));
await browser.close();
