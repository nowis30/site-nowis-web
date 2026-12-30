// Quest 2 Touch, WebXR xr-standard. Never share trigger state or a cooldown.
export function pedals(){
 const states=new Map()
 return {
  reset(){states.clear()},
  read(sources,emit){
   for(const src of states.keys())if(!sources.includes(src))states.delete(src)
   for(const src of sources){
    const pad=src.gamepad,hand=src.handedness
    if(src.hand||!['left','right'].includes(hand)||!pad?.buttons[0])continue
    const [trigger,,,stick,play,exit]=pad.buttons
    const last=states.get(src)
    const pressure=trigger.value??Number(trigger.pressed)
    // Require a release on entry/reconnect, including the click used to enter VR.
    const kick=pressure>=((last?.kick ?? true) ? .18 : .48)
    const next={kick,view:!!stick?.pressed,play:!!play?.pressed,exit:!!exit?.pressed}
    states.set(src,next)
    if(last)for(const key of ['kick','view','play','exit']){
     if(next[key]&&!last[key])emit(key,hand,pad)
    }
   }
  }
 }
}
// VR-only coordinates in metres, before the player's extra reach adjustment.
// Keep the original five lane numbers. The new voices are high tom, floor and ride.
export const pads=[
 [-.501,-.256,-.505,.134], // hi-hat
 [-.199,-.395,-.465,.151], // snare
 [0,-.535,-.740,.193],     // kick
 [.174,-.213,-.743,.135],  // medium rack tom
 [-.451,-.100,-.810,.154], // crash
 [-.158,-.196,-.752,.119], // high rack tom
 [.377,-.397,-.443,.172],  // floor tom
 [.497,-.141,-.782,.166],  // ride
]
export const voices=['Hi-hat','Snare','Kick','Tom médium','Crash','Tom aigu','Tom grave','Ride']
export const vrColors=['#5de5dd','#ff84b1','#cdff69','#b79bff','#ffbc59','#6faaff','#ff6a58','#fff380']
// Same musical lane, but a horizontal, reachable drum head for stick play.
export const stickKickPad=[.045,-.405,-.615,.125]
export function questPads(kickMode='pedal'){
 return kickMode==='stick'?pads.map((pad,lane)=>lane===2?stickKickPad:pad):pads
}
export const defaultReach=6
export function reach(value){
 return Number.isFinite(value)?Math.min(12,Math.max(0,Math.round(value))):defaultReach
}
// Test every playable disk and select the first crossing, including fast strokes.
// The physical kick is pedal-only; the optional horizontal kick is strikeable.
export function collision(prev,tip,kickMode='pedal'){
 if(!prev||prev.y<=tip.y)return -1
 let nearest=Infinity,hit=-1
 const coords=questPads(kickMode)
 for(let lane=0;lane<coords.length;lane++){
  if(lane===2&&kickMode!=='stick')continue
  const [x,y,z,r]=coords[lane]
  if(prev.y<y||tip.y>=y)continue
  const f=(prev.y-y)/(prev.y-tip.y)
  if(f<nearest&&Math.hypot(prev.x+(tip.x-prev.x)*f-x,prev.z+(tip.z-prev.z)*f-z)<=r){
   nearest=f;hit=lane
  }
 }
 return hit
}
