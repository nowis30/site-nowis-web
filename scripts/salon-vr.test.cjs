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
  // « Vertige » n'existe qu'en VR : il est dans le salon, jamais sur la page Jeux.
  const vrSeulement = ['vertige']
  for (const id of vrSeulement) assert.ok(games.some(g=>g.id===id)&&!expected.includes(id),id)
  assert.deepEqual(games.map(g=>g.id).filter(id=>!vrSeulement.includes(id)),expected)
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

test('Une chanson avec version 360 recréée offre le choix VR 360 ou 2D originale', async () => {
  const {collection, vr360Versions} = await import('../public/vr/library.mjs')
  const imports = require('../src/lib/cinema-imports.json')
  for (const [original, variant] of Object.entries(vr360Versions)) {
    assert.ok(videos.some(v => v.id === original), original)
    assert.ok(imports.some(v => v.id === variant), variant)
  }
  const catalog = [{id: 'n8LPysVfMog', title: 'Un plaster sur l’âme'},
    {id: 'nowis360001', title: 'Un plaster sur l’âme (VR 360)'}]
  // Before the 360 file is published, only the 2D clip is offered.
  let clips = collection(catalog, ['n8LPysVfMog'], [])
  assert.equal(clips.length, 1)
  assert.equal(clips[0].vr360, undefined)
  // Once published, it attaches to the song instead of becoming a second tile.
  clips = collection(catalog, ['n8LPysVfMog', 'nowis360001'], [])
  assert.equal(clips.length, 1)
  assert.equal(clips[0].video, '/api/vr/cinema?id=n8LPysVfMog')
  assert.equal(clips[0].vr360, '/api/vr/cinema?id=nowis360001')
  // Les trois chansons recréées sont déclarées.
  assert.deepEqual(Object.keys(vr360Versions).sort(),
    ['BJeLpZptHlU', 'XSieRmVdeIw', 'n8LPysVfMog'])
  // Seule la version 360 est publiée pour les lutins. Ne pas inventer un original 2D.
  clips = collection([{id: 'BJeLpZptHlU', title: 'Les farces des lutins du Pôle Nord'}],
    ['nowis360003'], [])
  assert.equal(clips.length, 1)
  assert.equal(clips[0].vr360, '/api/vr/cinema?id=nowis360003')
  assert.equal(clips[0].video, '')
  assert.ok(!('youtube' in clips[0]))
})
