import {partition} from './partition.mjs'
import {drumChart} from './kit.mjs'
import catalog from './catalog.json' with {type:'json'}
// The melody, the falling cues and the scoring engine use the same eighth-note grid.
export const tracks=[
 {name:'Minuit néon',style:'Synthwave',bpm:96,root:50,bass:[0,-4,-2,-5,0,3,-2,-5,0,-4,-2,-5,0,3,-5,0]},
 {name:'Soleil sur le fleuve',style:'Funk',bpm:112,root:52,bass:[0,5,0,-2,0,5,3,-2,0,5,0,-2,3,5,-2,0]},
 {name:'Hyperespace',style:'Électro',bpm:132,root:45,bass:[0,0,3,-2,0,-4,3,-2,0,0,3,-2,0,-4,-2,0]}
]
tracks.push(...catalog)
export function validGrid(g){
 return g&&Number.isInteger(g.duration)&&g.duration>=4000&&g.duration<=900000&&Number.isInteger(g.bpm)&&g.bpm>=60&&g.bpm<=185&&Array.isArray(g.beats)&&g.beats.length>=3&&g.beats.length<3400&&g.beats.every((t,i)=>Number.isInteger(t)&&t>=0&&t<g.duration-220&&(!i||t-g.beats[i-1]>=280))
}
export const levels=['Facile','Normal','Expert']
export const valid=(song,level)=>Number.isInteger(song)&&!!tracks[song]&&Number.isInteger(level)&&!!levels[level]
export function makeChart(options){
 const faithful=options.drums&&!options.improv
 const base=melody(faithful?{...options,seed:140+options.song,level:1}:options)
 if(faithful)return partition({...base,level:options.level})
 return options.drums?drumChart(base,options):base
}
function melody({song,level,seed,grid}){
 let state=seed>>>0;
 function pick(n){state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state*n/4294967296)}
 if(song>=3){
  const {bpm,beats,duration}=grid,beat=60000/bpm
  const track={...tracks[song],bpm},notes=[]
  let lane=pick(4)
  function add(t){
    if(notes.length)lane=(lane+1+pick(3))%4
    notes.push({t,lane})
  }
  for(let j=0;j<beats.length;j++){
    if(level===0&&j%2)continue
    add(beats[j])
    const gap=beats[j+1]-beats[j]
    if(level===2&&gap>=396&&pick(3)!==0)add(Math.round(beats[j]+gap/2))
  }
  return {track,song,notes,level,duration,beat,window:[205,138,96][level]}
 }
 const track=tracks[song],beat=60000/track.bpm,notes=[],bars=track.bass.length
 const patterns=[
  [[0,4],[0,4,6],[0,2,4],[0,4]],
  [[0,2,4,6],[0,2,5,6],[0,3,4,6],[0,2,4,7]],
  [[0,1,2,4,6,7],[0,2,3,4,5,6],[0,1,3,4,6,7],[0,1,2,3,4,6,7]]
 ]
 let lane=pick(4)
 for(let bar=0;bar<bars;bar++){
   const grid=bar===bars-1?[0,2,4]:patterns[level][bar===0?0:pick(4)]
   for(const step of grid){
     if(notes.length)lane=(lane+1+pick(3))%4
     const index=bar*8+step
     notes.push({index,lane,t:Math.round(index*beat/2)})
   }
 }
 return {track,notes,song,level,beat,duration:Math.round(bars*4*beat),window:[210,Math.min(155,Math.floor(beat*.245)),108][level]}
}
export function scorer(chart){
 const {notes,window:w}=chart
 const result={points:0,perfect:0,good:0,ok:0,miss:0,extra:0,combo:0,best:0,count:notes.length}
 const judged=new Set(),holds=new Map()
 if(chart.drums)Object.assign(result,{rolls:0,solos:0,bonus:0})
 let lastWild=-1,matched=null
 let cursor=0
 function advance(t){
   let miss=false
   while(cursor<notes.length&&notes[cursor].t+w<t){
     if(!judged.has(cursor)){
       result.miss++;result.combo=0;miss=true;judged.add(cursor)
     }
     cursor++
   }
   return miss
 }
 function up(lane,t){
   const n=holds.get(lane)
   if(!n)return null
   holds.delete(lane)
   if(t<n.end-60){result.combo=0;return 'short'}
   result.rolls++;result.points+=100;result.bonus+=100
   return 'roll'
 }
 function tap(lane,t){
   matched=null
   advance(t)
   let k=-1,d=w+1
   for(let i=cursor;i<notes.length&&notes[i].t<=t+w;i++){
     const diff=Math.abs(notes[i].t-t)
     if(!judged.has(i)&&(notes[i].lane===lane||notes[i].lane===-1)&&diff<d){d=diff;k=i}
   }
   if(k<0){
     result.combo=0;result.extra++;result.points=Math.max(0,result.points-30)
     return 'extra'
   }
   judged.add(k)
   const grade=d<=Math.round(.35*w)?'perfect':d<=Math.round(.7*w)?'good':'ok'
   result[grade]++;result.combo++;result.best=Math.max(result.best,result.combo)
   result.points+=({perfect:100,good:70,ok:40})[grade]
   const n=notes[k];matched=n
   if(n.end){holds.set(lane,n);return 'hold'}
   if(n.kind==='solo'){
     result.solos++
     const variety=lastWild>=0&&lastWild!==lane
     lastWild=lane
     if(variety){result.bonus+=25;result.points+=25;return 'variety'}
     return 'wild'
   }
   lastWild=-1
   return grade
 }
 return {advance,tap,up,holds,result,judged,get matched(){return matched}}
}
export function replay(chart,taps){
 const game=scorer(chart)
 let prev=-chart.window
 if(!Array.isArray(taps)||taps.length>chart.notes.length*3)return null
 for(const tap of taps){
  if(!Array.isArray(tap)||tap.length!==2)return null
  const [lane,t]=tap
  if(!Number.isInteger(lane)||lane<0||lane>(chart.drums?9:3)||!Number.isInteger(t)||t<prev||t>chart.duration)return null
  if(lane>=5){
    game.advance(t)
    if(!game.up(lane-5,t))return null
  }else game.tap(lane,t)
  prev=t
 }
 game.advance(chart.duration)
 return game.result
}
