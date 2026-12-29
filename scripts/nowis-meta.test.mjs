import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const read=name=>readFileSync('public/vr/meta/'+name,'utf8')

test('Meta release has its own manifest and a deliberately reviewed initial catalogue',()=>{
  const manifest=JSON.parse(read('manifest.webmanifest'))
  assert.equal(manifest.name,'NOWIS VR')
  assert.equal(manifest.start_url,'/vr/meta/index.html')
  assert.match(read('index.html'),/manifest\.webmanifest/)
  for(const icon of manifest.icons)assert.ok(existsSync('public'+icon.src))
  const games=JSON.parse(read('catalog.json'))
  assert.deepEqual(games.map(x=>x.id),['riposte','mecafab','smash-50','parchesi','poker','combien-de-oui'])
  for(const game of games)assert.ok(existsSync('public/vr/art/'+game.id+'.webp'))
  assert.match(read('launch.mjs'),/getDigitalGoodsService/)
  assert.match(read('launch.mjs'),/requestSession\('immersive-vr'/)
  assert.match(read('launch.mjs'),/videos:\[\]/)
})

test('Both WebXR feature candidates have separate promotional JPEGs',()=>{
  for(const file of ['riposte-banner.jpg','smash-50-banner.jpg']){
    const jpeg=readFileSync('public/vr/meta/'+file)
    assert.equal(jpeg.readUInt16BE(0),0xffd8)
    let i=2,dimensions
    while(i+8<jpeg.length){
      const marker=jpeg.readUInt16BE(i),length=jpeg.readUInt16BE(i+2)
      if([0xffc0,0xffc1,0xffc2].includes(marker)){
        dimensions=[jpeg.readUInt16BE(i+7),jpeg.readUInt16BE(i+5)];break
      }
      if(length<2)break
      i+=2+length
    }
    assert.deepEqual(dimensions,[2560,1440],file)
  }
})
