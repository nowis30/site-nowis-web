import * as C from './chess.js'
import {Engine as P,coordinates} from './parchesi.js'
import {yeux} from './prises.js'
import {bruit} from './sons.js'
import {confettis} from './jouets.js'
import {enFace} from './duo.js'

// A held piece follows its controller or a remote ray. Drops are checked by the rule engine.
function hold(k,p,options){
  const {T}=k
  let hand
  const project=(ray,local)=> {
    const r=ray.clone().applyMatrix4(p.matrixWorld.clone().invert())
    return local||r.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
  }
  k.handle=(ray,grip,who,start,end)=>{
    const q=grip?p.worldToLocal(grip.clone()):null
    if(start&&!hand){
      // On saisit la pièce par la tête comme par le pied : seule la distance au sol du plateau est large.
      const ecart=a=>Math.hypot(a.x-q.x,a.z-q.z)
      const nearby=q&&q.y>-.04&&q.y<.21&&options().filter(a=>ecart(a)<a.r*1.2).sort((a,b)=>ecart(a)-ecart(b))[0]
      const loc=project(ray)
      const item=nearby||options().find(a=>loc&&Math.hypot(a.x-loc.x,a.z-loc.z)<a.r)
      if(!item||!item.choose())return false
      const target=options().find(a=>a.id===item.id)
      if(!target)return true
      hand={...target,who,near:!!nearby}
    }
    if(!hand||hand.who!==who)return false
    const pos=project(ray,hand.near?q:null)
    if(pos&&pos.length()<1.6)hand.mesh.position.set(pos.x,Math.max(hand.near?.012:.08,Math.min(.45,pos.y-(hand.near?.075:0))),pos.z)
    if(end){
      const h=hand;hand=null
      h.mesh.position.set(h.x,.003,h.z)
      if(pos&&(!h.near||pos.y<.38)&&Math.hypot(pos.x-h.x,pos.z-h.z)>h.r*.55)h.drop(pos)
    }
    return true
  }
}
function piece(k,p,type,c,x,z,b,s,fn) {
  const a=k.group(p,x,.003,z)
  a.scale.setScalar(s);a.userData.action=fn
  k.disc(a,c,0,.009,0,.041,.018)
  k.disc(a,0xefbb67,0,.021,0,.035,.006)
  k.body(a,'cone',c,0,.055,0,.033,.084,.033)
  k.disc(a,c,0,.065,0,.027,.011)
  if(type==='P')k.orb(a,c,0,.087,0,.022)
  if(type==='R'){
    k.disc(a,c,0,.086,0,.031,.033)
    for(let i=0;i<6;i++)k.box(a,c,Math.cos(i*1.047)*.025,.11,Math.sin(i*1.047)*.025,.014,.018,.014)
  }
  if(type==='N'){
    k.box(a,c,0,.093,0,.035,.062,.039).rotation.x=-.32*b
    k.box(a,c,0,.119,.018*b,.035,.034,.072).rotation.x=.27*b
    for(const sign of [-1,1]){
      k.orb(a,0xffcc33,.017*sign,.122,.015*b,.006)
      k.body(a,'cone',c,.011*sign,.143,-.005*b,.009,.028,.009)
    }
  }
  if(type==='B'){k.body(a,'gem',c,0,.101,0,.03,.042,.03);k.orb(a,0xffc153,0,.142,0,.007)}
  if(type==='K'||type==='Q'){
    k.disc(a,c,0,.094,0,.02,.058)
    k.disc(a,0xffbe42,0,.12,0,.034,.018)
    if(type==='K'){
      k.box(a,c,0,.151,0,.013,.049,.014);k.box(a,c,0,.154,0,.042,.012,.014)
    }else for(let i=0;i<6;i++)k.orb(a,c,.026*Math.cos(i*1.047),.137,.026*Math.sin(i*1.047),.009)
  }
  // Chaque pièce a un petit visage tourné vers le joueur.
  if(type!=='N')yeux(k,a,0,{P:.09,R:.088,B:.104,K:.1,Q:.1}[type],type==='P'?.02:type==='R'?.03:.022,type==='P'?.0095:.0085)
  return k.fondre(a,'piece'+type+c+b)
}
export function chess(k){
  // À deux : chacun voit le plateau de son côté, et les couleurs changent à chaque revanche.
  const D=k.duo,moi=!D?'w':D.moi===D.tour%2?'w':'b',retourne=moi==='b'
  D?.asseoir(enFace(-.545))
  let g=C.newState(),selected=-1,targets=[],bot=!D,deadline=0,history=[],promotion=null,dernier=null
  const at=n=>(n-3.5)*(retourne?-.112:.112)
  const index=({r,c})=>r*8+c
  let legal=C.legalMoves(g)
  const f=confettis(k),CRIS={P:'hihi',N:'trompette',B:'couine',R:'tambour1',Q:'bravo',K:'pouet'}
  const play=(m,recu)=>{
    history.push(g);dernier=m
    const x=at(m.to.c)*.66,vers={x,y:-.24,z:(-.825+at(m.to.r))*.66},qui=g.board[m.from.r][m.from.c]
    bruit('bois',.8,x);bruit(CRIS[qui.type],.35,x)
    if(m.captured){setTimeout(()=>k.alive&&bruit(['aie','prout','couac','boing'][Math.random()*4|0],.7,x),160);f.eclat(vers,{nombre:26,couleur:m.captured.color==='w'?0xfff1cf:0x6a5cff})}
    g=C.applyMove(g,m);selected=-1;promotion=null;legal=C.legalMoves(g);deadline=k.time+.9;k.draw()
    if(D&&!recu)D.publier()
    if(!legal.length){bruit('fete');f.eclat({x:0,y:0,z:-.6},{nombre:100})}else if(C.inCheck(g,g.turn))bruit('corde',.9)
  }
  const choose=i=>{
    if(promotion||!legal.length||(bot||D)&&g.turn!==moi)return false
    const ms=legal.filter(m=>index(m.from)===selected&&index(m.to)===i)
    if(ms.length){if(ms.length>1){promotion=ms;k.draw()}else play(ms[0]);return false}
    if(!legal.some(m=>index(m.from)===i))return false
    selected=i;k.draw();return true
  }
  let roi=null
  k.tick=dt=>{
    f.tick(dt)
    if(roi)roi.rotation.z=Math.sin(k.time*26)*.09
    if(bot&&g.turn==='b'&&legal.length&&k.time>deadline){
      let score=Infinity,best
      for(const m of legal){
        const next=C.applyMove(g,m)
        const takes=C.legalMoves(next).filter(v=>v.captured)
        const cost=Math.max(C.materialEval(next),...takes.map(v=>C.materialEval(C.applyMove(next,v))))+Math.random()*12
        if(cost<score){score=cost;best=m}
      }
      play(best)
    }
  }
  D?.etat(()=>({g,m:dernier}),(e,arrive)=>{
    if(!arrive&&e.m&&g.turn!==e.g.turn)play(e.m,true)
    g=e.g;selected=-1;promotion=null;legal=C.legalMoves(g);k.draw()
  })
  let board=k.group(k.ui,0,-.415,-.825)
  hold(k,board,()=>targets)
  k.draw(()=>{
    const p=k.table(.92);targets=[];roi=null
    const white=g.turn==='w',check=C.inCheck(g,g.turn)
    k.msg(promotion?'Choisis ta promotion':!legal.length?(check?'Échec et mat · '+(D?(g.turn===moi?D.nom(1-D.moi)+' gagne':'tu gagnes, bravo !')+' · Rejouer pour la revanche':(white?'Noirs':'Blancs')+' gagnent'):'Pat · partie nulle'):
      D?(g.turn===moi?'À toi ! Prends une pièce '+(white?'blanche':'noire'):D.nom(1-D.moi)+' réfléchit')+(check?' · Échec':''):
      (white?'Blancs':'Noirs')+(check?' · Échec':'')+' · Prends une pièce puis dépose-la')
    if(!D)k.btn(bot?'Contre le robot':'Deux joueurs',-.42,.127,.4,()=>{bot=!bot;k.draw()})
    if(!D)k.btn('Annuler',.42,.127,.35,()=>{if(history.length){g=history.pop();if(bot&&g.turn==='b'&&history.length)g=history.pop();selected=-1;promotion=null;legal=C.legalMoves(g);k.draw()}})
    if(promotion)promotion.forEach((m,i)=>k.btn(({Q:'Dame',R:'Tour',B:'Fou',N:'Cavalier'})[m.promotion],(i-1.5)*.3,-.01,.28,()=>play(m)))
    g.board.forEach((row,r)=>row.forEach((v,c)=>{
      const i=r*8+c,x=at(c),z=at(r),dst=legal.some(m=>index(m.from)===selected&&index(m.to)===i)
      const action=()=>choose(i)
      k.box(p,selected===i?0xffb82f:dst?0x26dabe:(r+c)%2?0x435578:0xf9dca3,x,0,z,.11,.009,.11,action)
      if(dst)k.disc(p,v?0xff5466:0x037a69,x,.008,z,v?.049:.014,.005,action)
      if(v){
        const mesh=piece(k,p,v.type,v.color==='w'?0xfff1cf:0x252044,x,z,(v.color==='w')!==retourne?-1:1,1,action)
        if(check&&v.type==='K'&&v.color===g.turn)roi=mesh
        if((!D||g.turn===moi)&&legal.some(m=>index(m.from)===i))targets.push({mesh,id:i,x,z,r:.056,choose:action,drop:q=>{
          const s=retourne?-1:1,c=Math.round(s*q.x/.112+3.5),r=Math.round(s*q.z/.112+3.5)
          if(c>=0&&c<8&&r>=0&&r<8)choose(r*8+c)
        }})
      }
    }))
    k.batch(p,o=>o.parent===p)
  })
}
export function parch(k){
  const xy=coordinates(k.T),colors=[0xffcc37,0x5299ff,0xff566f,0x60f387]
  // À plusieurs, chaque ami prend une couleur; les robots gardent les places vides. Mon camp est toujours devant moi.
  const D=k.duo,SIEGE=[0,2,1,3],mien=D?SIEGE[D.moi]:0,humain=i=>D?SIEGE.indexOf(i)<D.n:i===0,tour=-mien*Math.PI/2
  const g=P.createGame({seats:P.COLORS.map((color,i)=>({color,name:D&&humain(i)?D.nom(SIEGE.indexOf(i)):P.COLOR_NAMES[color],type:humain(i)?'humain':'ia'}))})
  D?.asseoir(s=>{const a=(SIEGE[s]-mien)*Math.PI/2;return [Math.sin(a)*.545,-.545+Math.cos(a)*.545,a]})
  const f=confettis(k),mains=k.mains?.cotes||[],DES={x:.62,y:-.32,z:-.72},v=new k.T.Vector3()
  let sel=null,options=[],next=0,rollStart=-5,dice=[],tenus=null,elan={x:0,z:0}
  const location=(color,id,n)=>n<0?xy.baseSpot(color,id):n===P.META?xy.metaSpot(color,id):xy.cellCenter(color,n)
  const action=(m)=>{
    if(g.winner!=null)return
    if(D&&g.current!==mien&&(humain(g.current)||!D.arbitre))return
    if(m){
      const avant=g.players.map(p=>p.pawns.map(a=>a.p)),moi=g.current
      P.applyMove(g,m,Math.random);bruit('bois',.7);bruit('hihi',.25)
      const pris=g.players.some((p,i)=>i!==moi&&p.pawns.some((a,j)=>a.p<0&&avant[i][j]>=0))
      if(pris){setTimeout(()=>k.alive&&bruit(moi!==mien?'rire':'bravo'),200);bruit('aie',.8);f.eclat({x:0,y:-.1,z:-.55},{nombre:30,couleur:colors[moi]})}
      if(g.winner!=null){bruit(g.winner!==mien?'rire':'fete');f.eclat({x:0,y:0,z:-.55},{nombre:100})}
    }
    else{P.roll(g,Math.random);rollStart=k.time}
    lance=!m;sel=null;next=k.time+(D?1.2:.85);k.draw();D?.publier()
  }
  let lance=false
  D?.etat(()=>({g:{...g,log:[]},l:lance}),(e,arrive)=>{
    if(!arrive){if(e.l){rollStart=k.time;elan={x:0,y:.3,z:-.4}}else{bruit('bois',.6);if(e.g.players.some((p,i)=>p.pawns.some((a,j)=>a.p<0&&g.players[i].pawns[j].p>=0))){bruit('aie',.8);f.eclat({x:0,y:-.1,z:-.55},{nombre:30})}if(e.g.winner!=null&&g.winner==null){bruit(e.g.winner===mien?'fete':'rire');f.eclat({x:0,y:0,z:-.55},{nombre:100})}}}
    const noms=g.players.map(p=>p.name);Object.assign(g,e.g);g.players.forEach((p,i)=>{p.name=noms[i]});sel=null;next=k.time+1.2;k.draw()
  })
  const plan=k.group(k.ui,0,-.415,-.825);plan.rotation.y=tour
  hold(k,plan,()=>options)
  k.tick=dt=>{
    f.tick(dt)
    const t=k.time-rollStart,vol=t<.62,u=Math.min(1,t/.62),peut=g.current===mien&&g.phase==='roll'&&g.winner==null
    // Les dés se ramassent ensemble, se secouent et se lancent.
    for(const h of mains){
      if(!h.vue){if(tenus===h){tenus=null;h.des=false}continue}
      k.root.worldToLocal(k.rig.localToWorld(v.copy(h.p)))
      const pres=Math.hypot(v.x-DES.x,v.y-DES.y,v.z-DES.z)<.22
      if(peut&&pres&&!tenus){h.occupe=true;if(h.ferme&&!h.avantDes){tenus=h;k.mains.sentir(h,.45,40,'prendre')}}
      h.avantDes=h.ferme
      if(tenus===h){
        h.occupe=true
        if(h.v.length()>.5&&k.time>(h.secoue||0)){h.secoue=k.time+.13;bruit('plastique',.5,h.p.x);k.mains.vibrer(h,.3,22)}
        dice.forEach((d,i)=>{d.position.set(v.x+(i-.5)*.13,v.y,v.z);d.rotation.set(k.time*(3+h.v.length()*6),k.time*4+i,0)})
        if(!h.ferme){tenus=null;elan={x:v.x-DES.x,y:v.y-DES.y,z:v.z-DES.z};if(peut){action();k.mains.sentir(h,.3,30)}}
      }
    }
    if(!tenus)dice.forEach((d,i)=>{d.position.set(DES.x+(i-.5)*.15+elan.x*(1-u),DES.y+elan.y*(1-u)||DES.y,DES.z+elan.z*(1-u));if(vol){d.position.y+=Math.abs(Math.sin(u*6.3))*.12*(1-u);d.rotation.set((1-u)*14,(1-u)*9,0)}else d.rotation.set(-.5,0,0)})
    if(t>.62&&!g.pose){g.pose=true;bruit('bois',.9,.4)}else if(vol)g.pose=false
    if(!humain(g.current)&&(!D||D.arbitre)&&g.winner==null&&k.time>next)action(g.phase==='roll'?null:P.aiChoose(g))
  }
  k.draw(()=>{
    const p=k.table(1.03),s=.052,me=g.current===mien,moves=me?P.legalMoves(g):[]
    const current=g.players[g.current],roll=me&&g.phase==='roll'&&g.winner==null
    options=[];dice=[];p.rotation.y=tour
    k.msg(g.winner!=null?'Victoire · '+g.players[g.winner].name:(D&&me?'À toi':current.name)+' · '+(roll?'Ramasse les dés, secoue et lance':me?'Prends un pion et vise un halo':'Réflexion…'))
    function tile(pt,c,a){k.box(p,c,pt.x*s,.003,pt.y*s,.049,.009,.049,a)}
    for(let i=1;i<=68;i++)tile(xy.squareXY(i),P.SAFE.has(i)?0xa896be:0xefe1c5)
    g.dice.forEach((v,i)=>{
      const d=k.group(k.props,DES.x+(i-.5)*.15,DES.y,DES.z);dice.push(d)
      const go=()=>{if(roll)action()}
      k.box(d,0xfff2d2,0,0,0,.118,.118,.118,go)
      k.tag(d,v||'?',0,0,.06,.1,.1,'#fff4dc',go,false,'#211f43')
    })
    if(roll)k.btn('Lancer',-.4,.11,.3,()=>action())
    const seen=new Map()
    g.players.forEach(({color,pawns},i)=>{
      const home=xy.baseCenter(color)
      k.disc(p,colors[i],home.x*s,.004,home.y*s,.115,.009)
      for(let j=1;j<=7;j++)tile(xy.corridorXY(color,j),colors[i])
      pawns.forEach(({p:n,id})=>{
        const pt=location(color,id,n),key=pt.x+','+pt.y
        const x=pt.x*s+(seen.has(key)?.022:0),z=pt.y*s;seen.set(key,1)
        const legal=i===mien?moves.filter(m=>m.pawn===id):[]
        const choose=()=>{if(!legal.length)return false;sel=id;k.draw();return true}
        const mesh=piece(k,p,'P',colors[i],x,z,1,.48,choose);mesh.rotation.y=-tour
        if(!legal.length)return
        k.disc(p,sel===id?0xff8a33:0x34faff,x,.012,z,.026,.007,choose)
        const choices=legal.map((m,j)=>{
          const d=location(color,id,m.res.to)
          if(id===sel){
            k.disc(p,0xf447b5,d.x*s,.016,d.y*s,.026,.012,()=>action(m))
            k.btn('+'+m.value,.32+j*.18,.11,.16,()=>action(m))
          }
          return {x:d.x*s,z:d.y*s,m}
        })
        options.push({mesh,id,x,z,choose,r:.031,drop:q=>{
          const c=choices.find(a=>Math.hypot(a.x-q.x,a.z-q.z)<.037)
          if(c)action(c.m)
        }})
      })
    })
    k.batch(p,o=>o.parent===p)
  })
}
