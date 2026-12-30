import {cueColors} from '../lib/cues.mjs'
import {vrColors} from '../lib/quest.mjs'
import {columns,rows,views,tileX,targetY,tileY,readX,noteX} from '../lib/questGuide.mjs'

const ink='#120e24',cream='#fff9ec'
const names=['Hi-hat','Snare','Kick','Tom méd.','Crash','Tom aigu','Tom grave','Ride']
const keys=['Hi-hat','Snare','Kick','Tom','Crash']
const rowFor=names.map((_,i)=>rows.indexOf(i))
const rowY=i=>78+i*42
function box(c,x,y,w,h,fill,r=0,edge,line=2){
 c.fillStyle=fill
 if(!r){c.fillRect(x,y,w,h);return}
 c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
 if(edge){c.lineWidth=line;c.strokeStyle=edge;c.stroke()}
}
function text(c,str,x,y,size,color=cream,width=950,align='center'){
 c.font='bold '+size+'px sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
 c.fillText(str,x,y,width)
}
function tile(c,i,y,label,fill,edge,hot){
 const x=tileX(i)
 box(c,x-81,y-31,162,62,fill,13,edge,hot?5:3)
 text(c,label,x,y+2,30,fill===ink?edge:ink,150)
}
function tiles(c,round,t,flash){
 for(let i=0;i<5;i++){
  const x=tileX(i),color=cueColors[i]
  box(c,x-89,55,178,352,color+'19',14)
  box(c,x-1,55,2,274,color+'43')
  const lit=flash>=0&&columns[flash]===i
  tile(c,i,targetY,lit?names[flash]:keys[i],lit?color:ink,lit?cream:color,lit)
 }
 c.save();c.beginPath();c.rect(0,54,1024,362);c.clip()
 round.cues(t,round.score,({lane},dt)=>{
  const i=columns[lane],hot=Math.abs(dt)<=40
  const y=tileY(dt,round.lead)
  tile(c,i,y,names[lane],cueColors[i],hot?cream:ink,hot)
  if(lane>=5)box(c,tileX(i)-55,y-27,110,6,vrColors[lane],3)
 })
 c.restore()
}
function symbol(c,x,y,color,value){
 c.lineWidth=3.6;c.fillStyle=value===2?ink:color;c.strokeStyle=color
 c.beginPath();c.ellipse(x,y,11,7,-.34,0,Math.PI*2);c.fill();c.stroke()
 c.beginPath();c.moveTo(x+10,y);c.lineTo(x+10,y-23)
 for(let i=0;i<(value===16?2:value===8?1:0);i++){
  const top=y-23+i*8
  c.moveTo(x+10,top);c.quadraticCurveTo(x+22,top+2,x+22,top+9)
 }
 c.stroke()
}
function staff(c,round,t,flash,beat,easy){
 let soon=Infinity,focus=flash
 if(easy&&flash<0)round.cues(t,round.score,(n,dt)=>{if(dt<soon){soon=dt;focus=n.lane}})
 for(let r=0;r<8;r++){
  const lane=rows[r],y=rowY(r),color=vrColors[lane]
  const active=lane===focus
  box(c,0,y-21,1024,41,active?color+'38':r%2?'#211a36':'#19142c')
  box(c,155,y-1,869,active?4:2,color+(active?'':'91'))
  text(c,names[lane],142,y,26,color,136,'right')
 }
 c.save();c.beginPath();c.rect(155,54,869,362);c.clip()
 const beats=round.beats
 if(beats?.length){
  let b=round.beatIndex||0
  if(beats[b]>t&&b>0)b=0
  while(b+1<beats.length&&beats[b+1]<=t)b++
  round.beatIndex=b
  for(let i=b;i<beats.length&&beats[i]<=t+round.lead;i++)
   box(c,noteX(beats[i]-t,round.lead),55,i%4===0?3:2,361,i%4===0?'#ffffff53':'#ffffff22')
 }else{
  for(let i=Math.floor(t/beat);i*beat<=t+round.lead;i++)
   box(c,noteX(i*beat-t,round.lead),55,i%4===0?3:2,361,i%4===0?'#ffffff53':'#ffffff22')
 }
 box(c,readX-14,54,28,362,'#fff9ec1c')
 box(c,readX-2,54,4,362,cream)
 round.cues(t,round.score,({lane},dt,d,held,i)=>{
  const x=noteX(dt,round.lead),y=rowY(rowFor[lane])
  if(Math.abs(dt)<=40){c.strokeStyle=cream;c.lineWidth=2;c.beginPath();c.arc(x,y,16,0,Math.PI*2);c.stroke()}
  symbol(c,x,y,vrColors[lane],round.figures[i])
 })
 c.restore()
}
// A single shared canvas texture, independent of the distant concert screen.
export function drawGuide(c,chart,round,t,view,flash=-1,preview=false){
 box(c,0,0,1024,416,ink)
 if(view==='staff')staff(c,round,t,flash,chart.beat,chart.level===0)
 else tiles(c,round,t,flash)
 const {points,combo}=round.score.result
 text(c,views[view],25,27,27,'#ffe39b',260,'left')
 let hint=view==='staff'?'Joue sur le trait blanc':'Frappe quand les cases s’alignent'
 if(t<0&&!preview)hint='Départ dans '+Math.ceil(-t/chart.beat)
 else if(!preview&&round.rest>0)hint='Prochaine frappe dans '+round.rest+' s'
 text(c,hint,512,27,25,cream,438)
 text(c,preview?'Aperçu':points+' pts   × '+combo,998,27,27,'#cdff69',270,'right')
}
