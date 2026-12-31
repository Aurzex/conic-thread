const { createWorker } = require('tesseract.js');
const fs = require('fs'), path = require('path');
(async()=>{
  const dir = path.resolve(__dirname, '../bigrot');
  const out = path.resolve(__dirname, 'out');
  const files = fs.readdirSync(dir).filter(f=>f.endsWith('.jpg')).sort().reverse();
  const worker = await createWorker('chi_sim', 1, { langPath: path.resolve(__dirname, 'lang'), cachePath: path.resolve(__dirname, 'cache_rev') });
  const t0 = Date.now();
  for (let i=0;i<files.length;i++){
    const f = files[i]; const name = path.basename(f, '.jpg');
    const of = path.join(out, name + '.txt');
    if (fs.existsSync(of)) continue;
    try {
      const r = await worker.recognize(path.join(dir, f));
      fs.writeFileSync(of, r.data.text);
    } catch(e) { fs.writeFileSync(of, 'ERR '+e.message); }
    if (i%20===0) console.error(name, Math.round((Date.now()-t0)/1000)+'s');
  }
  await worker.terminate();
  console.log('done', files.length);
})().catch(e=>{console.error(e); process.exit(1)});
