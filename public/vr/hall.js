// Le hall : qui est où, qui invite qui. Aucun affichage ici, et rien n'arrive à quelqu'un sans son oui.
// Un « lieu » : t = l'endroit (hall, une table, un film), j = le jeu, y = vrai si on ne fait que regarder, v = la partie se regarde, m = micro ouvert.
export const HALL='hall',MUET_MS=15000,APPEL_MS=45000
const texte=(v,n)=>typeof v==='string'&&v.length<=n&&/^[a-z0-9:-]*$/.test(v)?v:''
export const lireLieu=d=>({t:texte(d?.t,40)||HALL,j:texte(d?.j,40),y:d?.y===true,v:d?.v===true,m:d?.m===true})

export function creerHall(lien,{surLieu=()=>{},surParti=()=>{},surAppel=()=>{},surOui=()=>{},surNon=()=>{},horloge=()=>performance.now()}={}){
  const lieux=new Map(),muets=new Set(),bloques=new Set(),attendus=new Map(),refus=new Map(),debrancher=[]
  let moi={t:HALL,j:'',y:false,v:false,m:false},appels=[],regles=''
  const present=id=>lieux.has(id)&&!bloques.has(id)
  /* Même endroit : on se voit et on s'entend. */
  const avecMoi=id=>present(id)&&lieux.get(id).t===moi.t&&!moi.t.startsWith('film')
  function accorder(){lien.entendre(id=>avecMoi(id)&&!muets.has(id))}
  const dire=a=>lien.dire('ou',{...moi,m:lien.micro},a)
  function changer(){accorder();surLieu()}
  function oublier(id){if(!lieux.delete(id))return;appels=appels.filter(a=>a.de!==id);attendus.delete(id);surParti(id);changer();surAppel()}
  function appeler(de,genre,jeu){
    // Un seul appel par personne, et on n'insiste pas après un non.
    if(!present(de)||horloge()-(refus.get(de)??-1e9)<20000)return
    const vieux=appels.find(a=>a.de===de);if(vieux&&vieux.genre===genre&&vieux.jeu===jeu){vieux.t=horloge();return}
    appels=[...appels.filter(a=>a.de!==de),{de,genre,jeu,t:horloge()}].slice(-7);surAppel()
  }
  debrancher.push(lien.sur('relie',id=>dire(id)),lien.sur('parti',oublier),lien.sur('pose',id=>{const l=lieux.get(id);if(l)l.vu=horloge()}),lien.sur('message',(de,t,d)=>{
    const l=lieux.get(de);if(l)l.vu=horloge()
    if(t==='ou'){
      const n=lireLieu(d),neuf=!l||['t','j','y','v','m'].some(k=>l[k]!==n[k]);lieux.set(de,{...n,vu:horloge()});if(!l)dire(de)
      if(neuf){changer();surLieu(de,!l)}
    }else if(bloques.has(de))return
    else if(t==='invite')appeler(de,'invite',texte(d?.j,40))
    else if(t==='demande'){if(moi.j&&!moi.y)appeler(de,'demande',moi.j);else lien.dire('non',0,de)}
    else if(t==='jarrive'){const a=attendus.get(de);if(a?.invite&&moi.j&&!moi.y){attendus.delete(de);surOui(de)}else lien.dire('non',0,de)}
    else if(t==='non'){if(attendus.delete(de))surNon(de)}
  }))
  // On redonne signe de vie; un casque déposé ou endormi disparaît du hall.
  const minuterie=setInterval(()=>{
    dire();const h=horloge();for(const [id,l] of [...lieux])if(h-l.vu>MUET_MS)oublier(id)
    const avant=appels.length;appels=appels.filter(a=>h-a.t<APPEL_MS);if(appels.length!==avant)surAppel()
    for(const [id,a] of attendus)if(h-a.t>2*APPEL_MS)attendus.delete(id)
  },4000);minuterie.unref?.()
  return {
    lieux,avecMoi,muets,bloques,present,
    get moi(){return moi},get appel(){return appels[0]||null},
    /* Tous ceux qu'on peut voir dans la liste, dans l'ordre d'arrivée. */
    get gens(){return lien.membres.filter(m=>!m.moi&&present(m.id)).map(m=>({...m,...lieux.get(m.id)}))},
    aller(l){const n={...moi,...l,m:lien.micro};if(['t','j','y','v','m'].every(k=>n[k]===moi[k]))return;moi=n;if(!moi.j)appels=appels.filter(a=>a.genre!=='demande'||(lien.dire('non',0,a.de),false));dire();changer()},
    inviter(id){if(!present(id))return;attendus.set(id,{invite:true,t:horloge()});lien.dire('invite',{j:moi.j},id)},
    demander(id){if(!present(id))return;attendus.set(id,{t:horloge()});lien.dire('demande',0,id)},
    attend:id=>attendus.has(id),
    /* Cette personne a-t-elle le droit de m'emmener à sa table ? Seulement si j'ai dit oui ou demandé. */
    permis(id){return attendus.delete(id)},
    repondre(a,oui){
      appels=appels.filter(x=>x!==a);if(!oui){refus.set(a.de,horloge());lien.dire('non',0,a.de)}
      else if(a.genre==='invite'){attendus.set(a.de,{t:horloge()});lien.dire('jarrive',0,a.de)}
      else surOui(a.de)
      surAppel()
    },
    couperSon(id){if(!muets.delete(id))muets.add(id);changer()},
    bloquer(id){bloques.add(id);appels=appels.filter(a=>a.de!==id);attendus.delete(id);surParti(id);changer();surAppel()},
    vider(){for(const id of [...lieux.keys()])oublier(id);muets.clear();bloques.clear();refus.clear();appels=[]},
    fermer(){clearInterval(minuterie);debrancher.forEach(f=>f())}
  }
}
/* Debout en cercle : chacun voit tout le monde, et les regards se croisent pour vrai. [x, z, angle] vu de la place « moi ». */
export function enCercle(i,moi,n){const r=n<3?1.2:1.2+n*.09,a=2*Math.PI*(i-moi)/n;return [r*Math.sin(a),-r+r*Math.cos(a),a]}
/* Pendant qu'on fouille dans les jeux, les autres se rangent de chaque côté des affiches. */
export const surLesCotes=i=>[[-1.45,-1.2,-2.3],[1.75,-.75,2],[-1.9,-.3,-1.8],[1.95,.05,1.6],[-1.7,.75,-1.1],[1.6,.9,1],[0,1.7,0]][i%7]
