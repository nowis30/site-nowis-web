let ctx, master, noise;
export function audio(enabled=true){
 try{
  if(!ctx){
    ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
    master=ctx.createGain();master.connect(ctx.destination);
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.12),ctx.sampleRate);
    const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  }
  master.gain.value=enabled?.55:0;
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
 }catch{}
}
export function tone(freq,dur,vol,type='sine',delay=0,end){
 if(!master)return;
 const t=ctx.currentTime+delay,osc=ctx.createOscillator(),amp=ctx.createGain();
 osc.type=type;osc.frequency.setValueAtTime(freq,t);
 if(end)osc.frequency.exponentialRampToValueAtTime(end,t+dur*.7);
 amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(vol,t+.006);
 amp.gain.exponentialRampToValueAtTime(.0001,t+dur);
 osc.connect(amp).connect(master);osc.start(t);osc.stop(t+dur+.02)
}
export function note(n,delay=0){
 const f=[293.66,349.23,440,523.25][n];
 tone(f,.55,.53,'triangle',delay);tone(f*2,.29,.13,'sine',delay);tone(f*1.5,.39,.08,'sine',delay+.02)
}
export function drum(i,b){
 if(!master)return;
 tone(148,.22,.62,'sine',0,42);
 tone([73.42,65.41,87.31,55][Math.floor(i/4)%4],b*.00075,.27,'triangle',.01)
 for(const offset of i%2?[0,b/2000]:[b/2000]){
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),a=ctx.createGain(),t=ctx.currentTime+offset;
  s.buffer=noise;f.type='highpass';f.frequency.value=offset?5000:2400;
  a.gain.setValueAtTime(offset?.11:.19,t);a.gain.exponentialRampToValueAtTime(.0001,t+.10);
  s.connect(f).connect(a).connect(master);s.start(t)
 }
}
export function soundBus(){return {ctx,master,noise}}
