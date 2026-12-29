import {kit} from './kit.js'
import {guide,robot} from './guide.js'
import {chess,parch} from './royal.js'
import {boards} from './boards.js'
import {orbit,targets,pathGame} from './motion.js'
import {rally,stacks,flight,toys} from './arcade.js'
import {wordsGame,trivia,bluff} from './words.js'
import {cinema,films} from './cinema.js'
const modes=new Map()
for(const [fn,ids] of [
  [chess,'chess'],[parch,'parchesi'],[orbit,'pac-man'],
  [boards,'tic-tac-toe connect-four memory-card sudoku minesweeper sliding-puzzle 2048 candy-crush solitaire'],
  [wordsGame,'wordle hangman type-number-guessing speak-number-guessing typing typing-challenge speed-typing'],
  [trivia,'quiz combien-de-oui heritier'],[bluff,'poker'],
  [targets,'snatcher fruit-slicer archery shape-clicker insect-catch whack-a-mole emoji-catcher'],
  [pathGame,'snake tilting-maze crossy-road'],[rally,'ping-pong breakout'],[stacks,'tower-blocks tetris'],
  [flight,'doodle-jump flappy-bird'],[toys,'rock-paper-scissors dice-roll-simulator simon-says']
])for(const id of ids.split(' '))modes.set(id,fn)
export const supports=id=>modes.has(id)
const names={'pac-man':'Orbite · Chasseur de cristaux','candy-crush':'Accords de perles','flappy-bird':'Portails cosmiques','doodle-jump':'Nuages électriques',tetris:'Puits de cristaux',solitaire:'Pyramide',heritier:'Défi immobilier',poker:'Duel de bluff',snatcher:'Pistache · Défense'}
export const display=item=>names[item.id]||item.title
export function studio(T,rig,data,update,leave,recenter,screen){
  let active,game,helper,theme=0,old,paused=false
  const sources=[...(data.publicFilms||[]),...films,...data.local]
  const bot=robot(T,rig,talk)
  const light=new T.HemisphereLight(0xfff6ef,0xb3adff,1.84)
  const sun=new T.DirectionalLight(0xffe7cd,2.46);sun.position.set(-2,4,2)
  rig.add(light,sun)
  const themes=['Citadelle','Rock','Aurore']
  const lobby=kit(T,rig)
  function scenery(){
    lobby.clear()
    screen.visible=theme!==0||!game
    const {box,disc,body,group,props}=lobby
    const neon=[0xfdbd4d,0xff5695,0x5cffe8][theme]
    const metal=[0x544659,0x291738,0x0a2858][theme]
    light.color.set([0xffead7,0xffd5ef,0xc8faff][theme])
    for(let i=0;i<12;i++){
      const a=group(props);a.rotation.y=i*Math.PI/6
      if(!theme&&game){
        box(a,metal,0,.26,-4.33,2.36,4,.18)
        for(let j=-1;j<=1;j++)box(a,0x796373,j*.72,2.44,-4.33,.44,.48,.25)
        disc(a,0x938076,1.035,0,-3.842,.204,3.5)
        box(a,i%2?0x71213c:0x294489,0,.44,-4.19,.77,1.78,.057)
        body(a,'gem',neon,0,.48,-4.12,.21,.39,.056)
      }else{
        if(game&&theme===2){
          for(let j=0;j<4;j++)body(a,'gem',j%2?0x38c5aa:0x693dba,.7-j*.38,-1.25,-3.62,.26,1.8-j*.33,.31)
          body(a,'ring',0x64cdea,0,1.84,-3.88,.85,.85,.85)
        }
        box(a,metal,1.05,0,-4.3,.192,3.51,.26)
        box(a,neon,1.05,0,-4.158,.033,3.33,.024)
      }
    }
    for(const side of [-1,1]){
      const p=group(props,side*2.76,-1.57,-2.34);p.rotation.y=-side*.68
      for(let i=0;i<3;i++){
        box(p,metal,0,.4+i*.805,0,.826,.79,.58)
        disc(p,0x141225,0,.4+i*.805,.3,.31,.035).rotation.x=Math.PI/2
        body(p,'ring',neon,0,.4+i*.805,.325,.285,.285,.285)
      }
    }
    lobby.batch(props)
  }
  scenery()
  function talk(){
    if(helper){helper.close();helper=null;paused=false;if(active)active.root.visible=true;return}
    paused=true
    if(active){active.root.visible=false;active.suspend?.()}
    helper=kit(T,rig)
    guide(helper,game?'jeu '+display(game):'accueil',talk)
  }
  function close(){
    helper?.close();active?.close();helper=active=game=undefined;paused=false;scenery()
  }
  function begin(){
    close();active=kit(T,rig);recenter()
    return active
  }
  function launch(item){
    if(!supports(item.id))return leave(item)
    const k=begin()
    game=item;scenery()
    const tools=[
      ['Galerie',update],['Rejouer',()=>launch(item)],
      [themes[theme]+' ›',()=>{theme=(theme+1)%3;scenery();themeLabel()}],
      ['Original ↗',()=>leave(item)]
    ]
    let themeObj
    function themeLabel(){
      themeObj?.removeFromParent()
      themeObj=k.tag(k.ui,themes[theme]+' →',.245,.535,-1.6,.466,.097,'#44365e',tools[2][1])
    }
    tools.forEach(([name,action],i)=>{if(i!==2)k.tag(k.ui,name.replace('↗','→'),(i-1.5)*.49,.535,-1.6,.466,.097,'#372450',action)})
    themeLabel()
    k.tag(k.ui,display(item)+' · Édition VR',0,.687,-1.61,1.35,.119,'#181633',null,false,'#6dfbeb')
    modes.get(item.id)(k,item.id)
  }
  function film(i){
    const k=begin()
    screen.visible=false
    cinema(k,sources[i],cinemaList,()=>film((i+1)%sources.length))
  }
  function cinemaList(page=0){
    const k=begin()
    k.msg('Cinéma immersif · '+sources.length+' films')
    sources.slice(page*6,page*6+6).forEach((s,j)=>{
      const x=(j%3-1)*.555,y=.067-Math.floor(j/3)*.38
      const fn=()=>film(page*6+j)
      k.box(k.props,[0x6043a4,0x176265,0x942654][j%3],x,y,-1.55,.524,.35,.095,fn)
      k.body(k.props,'cone',0x79ffe1,x,y+.058,-1.475,.068,.11,.068,fn).rotation.z=-Math.PI/2
      const split=s.title.lastIndexOf(' ',19)
      const title=s.title.length>18&&split>0?s.title.slice(0,split)+'\n'+s.title.slice(split+1,48):s.title
      k.tag(k.props,title,x,y-.093,-1.493,.49,.135,'#141636',fn)
    })
    k.btn('Galerie',0,-.601,.4,update)
    if(page)k.btn('Avant',-.5,-.601,.4,()=>cinemaList(page-1))
    if(page*6+6<sources.length)k.btn('Suite',.5,-.601,.4,()=>cinemaList(page+1))
  }
  function web(item){
    const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')
    let index=sources.findIndex(s=>s.id===item.id)
    if(index<0)index=sources.findIndex(s=>!s.id&&(s.title.includes(item.id)||key(s.title.replace(/\.[a-z0-9]{2,5}$/i,''))===key(item.title)))
    if(index>=0)return film(index)
    const k=begin()
    k.msg(item.title)
    k.tag(k.props,'Cette vidéo est disponible sur YouTube.\nSa lecture ouvre le navigateur du casque.',0,.03,-1.43,1.54,.25)
    k.btn('Rester en VR',-.51,-.217,.47,update)
    k.btn('Cinéma 3D',0,-.217,.47,()=>cinemaList())
    k.btn('YouTube →',.51,-.217,.47,()=>leave(item))
  }
  function press(c,start,ray,point){
    if(!helper&&active?.handle?.(ray,point,c,start,!start))return
    if(!start)return
    const o=c.userData.focus
    if(o?.parent)o.userData.action?.(ray,c)
  }
  return {
    get busy(){return !!(active||helper)},get game(){return game},
    close,launch,cinemaList,web,press,talk,
    dispose(){close();bot.k.close();lobby.close()},
    hit(ray){
      const group=helper?.root||active?.root
      const hits=ray.intersectObjects(group?[group,bot.g]:[bot.g],true)
      for(const h of hits){
        let o=h.object
        if(o.isInstancedMesh&&o.userData.targets)o=o.userData.targets[h.instanceId]
        while(o&&!o.userData.action)o=o.parent
        if(o)return {object:o,distance:h.distance,point:h.point,physical:true}
      }
    },
    point(c,ray,grip){
      if(!active||helper)return
      active.handle?.(ray,grip,c,false,false)
      active.aim?.(ray,c.userData.side)
      if(grip)active.contact?.(rig.worldToLocal(grip.clone()))
    },
    tick(t,sources){
      const dt=Math.min(.05,Math.max(0,(t-(old??t))/1000));old=t
      bot.animate(t/1000)
      if(!paused)active?.step(dt,sources)
      helper?.step(dt,sources)
    }
  }
}
