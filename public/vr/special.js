import {bruit} from './sons.js'

// Load only the selected experience. Late imports must never replace the next room.
export function special(k,id){
  k.msg('Préparation du jeu…')
  const load={
    'smash-50':()=>import('./smash.js?v=27'),
    vertige:()=>import('./vertige.js?v=27'),
    mecafab:()=>import('./atelier-vr.js?v=27'),
    terre:()=>import('./ile.js?v=27'),
    riposte:()=>import('./concert.js?v=27')
  }
  load[id]().then(m=>{if(k.alive)return m.play(k,bruit)}).catch(error=>{
    if(k.alive)k.host.recover(error)
  })
}
