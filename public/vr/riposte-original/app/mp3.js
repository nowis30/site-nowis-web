let installing
async function decoderClass(){
 if(!globalThis['mpg123-decoder']&&!installing){
   installing=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='/vr/riposte-original/assets/mpg123-decoder.min.js'
    script.charset='UTF-8'
    script.onload=resolve
    script.onerror=()=>{installing=null;script.remove();reject(new Error('Décodeur secondaire indisponible'))}
    document.head.append(script)
   })
 }
 if(installing)await installing
 return globalThis['mpg123-decoder'].MPEGDecoder
}
export async function portableDecode(bytes,duration,ctx){
 const Decoder=await decoderClass()
 const decoder=new Decoder()
 await decoder.ready
 // Decode incrementally. No full, uncompressed intermediate copy of a song.
 let out,written=0,stride
 try{
  for(let start=0;start<bytes.byteLength;start+=32768){
   const block=new Uint8Array(bytes,start,Math.min(32768,bytes.byteLength-start))
   const {channelData,sampleRate,samplesDecoded}=decoder.decode(block)
   if(!samplesDecoded)continue
   if(!out){
     stride=sampleRate>=40000&&duration>20000?2:1
     const rate=sampleRate/stride
     out=ctx.createBuffer(Math.min(2,channelData.length),Math.ceil(duration*rate/1000),rate)
   }
   if(out.sampleRate*stride!==sampleRate)throw new Error('Format MP3 variable')
   const count=Math.min(out.length-written,Math.floor(samplesDecoded/stride))
   for(let ch=0;ch<out.numberOfChannels;ch++){
    const input=channelData[ch]||channelData[0],dest=out.getChannelData(ch)
    if(stride===1)dest.set(input.subarray(0,count),written)
    else for(let j=0;j<count;j++)dest[written+j]=.5*(input[2*j]+input[2*j+1])
   }
   written+=count
   if(written===out.length)break
   if(start%524288===0)await new Promise(r=>setTimeout(r,0))
  }
  if(!out||out.length-written>out.sampleRate*.15)throw new Error('MP3 incomplet')
  return out
 }finally{decoder.free()}
}
export async function decode(bytes,duration,live,rate=44100){
 let context
 try{
   const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext
   context=Offline?new Offline(2,1,rate):live
   const result=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Décodage trop long')),15000)
    const ok=b=>{clearTimeout(timer);resolve(b)}
    const fail=err=>{clearTimeout(timer);reject(err)}
    try{context.decodeAudioData(bytes.slice(0),ok,fail)?.then(ok,fail)}catch(e){fail(e)}
   })
   if(Math.abs(result.duration*1000-duration)<165)return result
 }catch{}
 return portableDecode(bytes,duration,live||context)
}
