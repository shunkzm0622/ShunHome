const fs=require('node:fs'),assert=require('node:assert/strict')
let manifest=JSON.parse(fs.readFileSync('public/manifest.webmanifest'))
assert.equal(manifest.display,'standalone')
let html=fs.readFileSync('public'+manifest.start_url,'utf8')
assert.ok(html.includes('apple-touch-icon'))
for(let file of [...manifest.icons,{src:'/home-180.png',sizes:'180x180'}]){
 let png=fs.readFileSync('public'+file.src)
 assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),file.sizes)
}
console.log('PASS iOS web manifest and icons')
