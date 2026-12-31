const { createWorker } = require('tesseract.js');
(async()=>{
  const worker = await createWorker('chi_sim', 1, { langPath: __dirname + '/lang', cachePath: __dirname + '/cache' });
  const r = await worker.recognize(process.argv[2]);
  console.log(r.data.text.slice(0,1500));
  await worker.terminate();
})().catch(e=>{console.error('ERR',e.message)});
