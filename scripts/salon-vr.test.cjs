const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const games = require('../public/vr/games.json')
const {channel, videos} = require('../public/vr/clips.json')
const read = path => readFileSync(path, 'utf8')
const slugs = file => Array.from(read('src/components/jeux/'+file).matchAll(/slug: '([^']+)'/g), m=>m[1])

test('Le salon reprend chaque jeu et chaque illustration une seule fois', () => {
  const featured = slugs('GamesScreen.tsx')
  const expected = [...featured,...slugs('gameCatalog.ts')]
  assert.deepEqual(games.map(g=>g.id),expected)
  assert.equal(new Set(expected).size,expected.length)
  const covers = new Set()
  for (const game of games) {
    assert.ok(game.title.trim())
    const bytes = readFileSync('public/vr/art/'+game.id+'.webp')
    assert.equal(bytes.toString('ascii',8,12),'WEBP')
    covers.add(bytes.toString('base64'))
  }
  assert.equal(covers.size,games.length)
  assert.match(read('next.config.js'),/source: '\/vr', destination: '\/vr\/index.html'/)
})

test('Les vidéos de Nowis Morin ont un titre, une durée et un identifiant YouTube unique', () => {
  assert.equal(channel,'UCFx4xRldiLu_PIbMoKFuWNw')
  assert.ok(videos.length>=112)
  assert.equal(new Set(videos.map(v=>v.id)).size,videos.length)
  for(const video of videos){
    assert.match(video.id,/^[\w-]{11}$/)
    assert.ok(video.title.trim())
    assert.match(video.duration,/^\d+(:\d{2}){1,2}$/)
  }
})
