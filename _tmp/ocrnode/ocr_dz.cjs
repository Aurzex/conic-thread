const { createWorker } = require('tesseract.js');
const fs = require('fs'), path = require('path');
(async()=>{
  const dir = path.resolve(__dirname, '../dzpages');
  const out = path.resolve(__dirname, 'out_dz');
  const files = fs.readdirSync(dir).filter(f=>f.endsWith('.jpg')).sort();
  const worker = await createWorker('chi_sim', 1, { langPath: path.resolve(__dirname, 'lang'), cachePath: path.resolve(__dirname, 'cache') });
  for (const f of files){
    const name = path.basename(f, '.jpg');
    const of = path.join(out, name + '.txt');
    if (fs.existsSync(of)) continue;
    const r = await worker.recognize(path.join(dir, f));
    fs.writeFileSync(of, r.data.text);
  }
  await worker.terminate();
  console.log('done', files.length);
})().catch(e=>{console.error(e); process.exit(1)});
