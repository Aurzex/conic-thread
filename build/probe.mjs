import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchBrowser } from './browser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.join(__dirname, 'book.html')).href, { waitUntil: 'load', timeout: 120000 });
  const info = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')];
    return imgs.map((im, i) => {
      const r = im.getBoundingClientRect();
      return { i, complete: im.complete, nw: im.naturalWidth, nh: im.naturalHeight,
               w: Math.round(r.width), h: Math.round(r.height),
               src: im.getAttribute('src').slice(0, 30) };
    });
  });
  console.log('img 总数:', info.length);
  for (const x of info) console.log(JSON.stringify(x));
} finally {
  await browser.close();
}
