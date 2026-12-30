import {bruit} from './sons.js'

// Load only the selected experience. Late imports must never replace the next room.
export function special(k,id){
  k.msg('Préparation du jeu…')
  const load={
    'smash-50':()=>import('./smash.js?v=26'),
    vertige:()=>import('./vertige.js?v=26'),
    mecafab:()=>import('./atelier-vr.js?v=26'),
    terre:()=>import('./ile.js?v=26'),
    riposte:()=>import('./concert.js?v=26')
  }
  load[id]().then(m=>{if(k.alive)return m.play(k,bruit)}).catch(error=>{
    if(k.alive)k.host.recover(error)
  })
}
