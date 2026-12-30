// Relative to the same millisecond clock as scorer.tap. A frame skip or a
// paused tab cannot accumulate animation drift. Only visit the visible window.
export const leadFor=level=>[2450,1920,1500][level]
export const cueColors=['#5de5dd','#ff84b1','#cdff69','#b79bff','#ffbc59']
export const closingTime=420
export function cueStream(chart){
 const {notes,window:w}=chart,lead=leadFor(chart.level)
 let first=0,lastTime=-Infinity
 return (t,score,visit)=>{
  if(t<lastTime)first=0
  lastTime=t
  while(first<notes.length&&Math.max(notes[first].end||0,notes[first].t+w)<t)first++
  let end=first
  while(end<notes.length&&notes[end].t<=t+lead)end++
  // Paint nearer hits last, particularly during rapid rolls and chords.
  for(let i=end-1;i>=first;i--){
   const note=notes[i],held=!!note.end&&score.holds.get(note.lane)===note
   if(!held&&(score.judged.has(i)||note.t+w<t))continue
   const dt=held?0:note.t-t
   const distance=Math.max(0,dt/lead)
   visit(note,dt,distance,held,i)
  }
 }
}
