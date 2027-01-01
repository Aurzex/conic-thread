import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchBrowser } from './browser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const browser = await launchBrowser({ protocolTimeout: 600000 });
try {
  const page = await browser.newPage();
  // 打印参数：A4（210×297mm），页边距 16/18/18mm，scale = 2/3。
  // 版心 CSS 像素 = 毫米宽 × (96/25.4) ÷ scale。
  const scale = 2 / 3;
  const pxPerMm = 96 / 25.4;
  const contentW = (210 - 18 - 18) * pxPerMm / scale; // ≈ 986.5
  const contentH = (297 - 16 - 18) * pxPerMm / scale; // ≈ 1491.0
  await page.setViewport({ width: Math.round(contentW), height: 1600 });
  await page.goto(pathToFileURL(path.join(__dirname, 'book.html')).href, { waitUntil: 'load', timeout: 180000 });
  await page.addStyleTag({ content: '@page { size: A4; margin: 16mm 18mm 18mm; } body { padding: 0; }' });
  await page.emulateMediaType('print');
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  });
  const m = await page.evaluate(contentH => {
    const sections = [...document.querySelectorAll('section.doc')];
    const rows = sections.map(s => ({ src: s.dataset.src, h: s.getBoundingClientRect().height }));
    const total = rows.reduce((a, r) => a + r.h, 0);
    const cnt = {
      mathBlock: document.querySelectorAll('.math-block').length,
      table: document.querySelectorAll('table').length,
      h1: document.querySelectorAll('h1').length,
      img: document.querySelectorAll('img').length,
    };
    return { pageH: Math.round(contentH), total: Math.round(total), est: Math.ceil(total / contentH), cnt, rows: rows.length };
  }, contentH);
  console.log(`版心尺寸(CSS px): ${Math.round(contentW)} × ${Math.round(contentH)}（scale=${scale}）`);
  console.log('内容总高度(px):', m.total);
  console.log('理论最少页数:', m.est);
  console.log('章节数:', m.rows);
  console.log('块统计:', JSON.stringify(m.cnt));
} finally {
  await browser.close();
}
