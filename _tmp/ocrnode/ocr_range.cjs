const { createWorker } = require('tesseract.js');
const fs = require('fs'), path = require('path');
const [lo, hi] = process.argv.slice(2).map(Number);
(async()=>{
  const dir = path.resolve(__dirname, '../bigrot');
  const out = path.resolve(__dirname, 'out');
  const files = fs.readdirSync(dir).filter(f=>f.endsWith('.jpg')).sort();
  const worker = await createWorker('chi_sim', 1, { langPath: path.resolve(__dirname, 'lang'), cachePath: path.resolve(__dirname, 'cache') });
  for (let i=lo;i<=hi;i++){
    const f = 'p-' + String(i).padStart(3,'0');
    const of = path.join(out, f + '.txt');
    if (fs.existsSync(of)) continue;
    const r = await worker.recognize(path.join(dir, f + '.jpg'));
    fs.writeFileSync(of, r.data.text);
  }
  await worker.terminate();
  console.log('range done', lo, hi);
})().catch(e=>{console.error(e); process.exit(1)});
