import {cueStream,leadFor} from './cues.mjs'

// Keep the eight physical targets distinct, even where a column is shared.
export const columns=[0,1,2,3,4,3,3,4]
export const rows=[4,7,0,5,3,6,1,2]
export const viewKey='riposte.vr.guide'
export const views={tiles:'Carreaux',staff:'Partition écrite'}
export function nextView(view){return view==='staff'?'tiles':'staff'}

// The figures are reading aids. Derive their lengths from consecutive attacks
// on a voice, without snapping or changing the underlying hit times.
export function notation({notes,beat},beats){
 const next=Array(8).fill(Infinity)
 const figures=new Uint8Array(notes.length)
 let b=(beats?.length||0)-1
 for(let i=notes.length-1;i>=0;i--){
  const {lane,t}=notes[i]
  while(b>0&&beats[b]>t)b--
  const pulse=(b>=0&&beats[b+1]-beats[b])||beat
  const gap=(next[lane]-t)/pulse
  figures[i]=gap<.375?16:gap<.75?8:gap<1.5||!Number.isFinite(gap)?4:2
  next[lane]=t
 }
 return figures
}

export function guideState(chart,beats){
 return {beats,lead:leadFor(chart.level),cues:cueStream(chart),figures:notation(chart,beats)}
}
export const tileX=column=>132+190*column
export const targetY=362
export const readX=216
export const tileY=(dt,lead)=>targetY-(targetY-14)*dt/lead
export const noteX=(dt,lead)=>readX+832*dt/lead
