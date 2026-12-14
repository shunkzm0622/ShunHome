const fs=require('node:fs'),sharp=require('sharp')
const assets={
 'lucide/dist/umd/lucide.min.js':'icons.js',
 '@zxing/library/umd/index.min.js':'zxing.js',
 'tesseract.js/dist/tesseract.min.js':'tesseract.min.js',
 'tesseract.js/dist/worker.min.js':'worker.min.js',
 'tesseract.js-core/tesseract-core-lstm.wasm.js':'tesseract-core-lstm.wasm.js',
 '@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz':'vie.traineddata.gz'
}
for(const [src,target] of Object.entries(assets))fs.copyFileSync('node_modules/'+src,'public/'+target)
Promise.all([180,192,512,1024].map(n=>sharp('public/app-icon.svg').resize(n).removeAlpha().png().toFile('public/home-'+n+'.png'))).catch(err=>{console.error(err);process.exitCode=1})
