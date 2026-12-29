const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const code = readFileSync('public/jeux/arcade-xr.js', 'utf8')
const catalog = readFileSync('src/components/jeux/gameCatalog.ts','utf8')
const games = Array.from(catalog.matchAll(/slug: '([^']+)'/g), match=>match[1])

async function setup(game, supported) {
  let mounted = null, sessions = 0, ready
  const script = {dataset:{game}}
  const window = {XRWebGLLayer: class {},requestAnimationFrame(){},cancelAnimationFrame(){}}
  const document = {
    currentScript:script, readyState:'complete',
    createElement:()=>({dataset:{},style:{}}),
    body:{append:el=>{mounted=el}},
    documentElement:{removeAttribute(){}},
    addEventListener:(type,fn)=>{if(type==='nowis:ready')ready=fn}
  }
  if(games.includes(game)){ window.frameElement={};document.URL='about:srcdoc' }
  const xr = {
    isSessionSupported:async mode=>mode==='immersive-vr'&&supported,
    requestSession:async()=>{sessions++;throw Error('refus')}
  }
  vm.runInNewContext(code,{document,window,navigator:{xr},console:{warn(){}},dispatchEvent(){},Event})
  await new Promise(resolve=>setImmediate(resolve))
  ready?.()
  return {mounted,sessions:()=>sessions}
}

test('Un profil VR pour chaque jeu intégré et chaque écran autonome',async()=>{
  assert.ok(games.length>0)
  for(const id of [...games,'parchesi','snatcher','combien-de-oui','poker','heritier']){
    const {mounted,sessions}=await setup(id,true)
    assert.equal(mounted?.dataset.arcadeXr,id,id)
    assert.equal(sessions(),0)
    await mounted.onclick()
    assert.equal(sessions(),1)
    assert.equal(mounted.disabled,false)
    assert.equal(mounted.style.display,'block')
  }
})

test('Aucun lanceur pour Village IA, les jeux inconnus ou un casque non pris en charge',async()=>{
  for(const id of ['village','inconnu','constructor','terre','mecafab','riposte']){
    assert.equal((await setup(id,true)).mounted,null)
  }
  assert.equal((await setup(games[0],false)).mounted,null)
})
