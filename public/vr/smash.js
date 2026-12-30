// The studio runs the original complete Smash 50, not a miniature remake.
let runtime=null, serial=0;
export async function play(k){
  const id=++serial;
  k.msg('Chargement du vrai Smash 50 : tournois, arcade et magasin.');
  const {createSmash}=await import('../jeux/smash-50/experience.js?v=25');
  if(!k.alive||id!==serial)return;
  const game=runtime||=createSmash({embedded:true});
  k.dispose=()=>{if(id===serial){serial++;game.detach()}};
  k.suspend=()=>game.suspend();
  const ok=await game.attach({host:k.host,duo:k.duo,onExit:()=>{if(k.alive)k.gallery()}});
  if(!ok||!k.alive||id!==serial)return;
  k.external=(t,frame)=>game.frame(t,frame);
}
