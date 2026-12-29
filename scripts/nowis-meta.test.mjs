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
