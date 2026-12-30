// 5-ms onset envelope, weighted by short-term bass, broadband and treble energy.
// Estimate the predominant beat, then re-align it to nearby transients throughout the song.
export function detect(samples,rate){
 const duration=Math.floor(samples.length*1000/rate)
 if(duration<4000||duration>900000)throw new Error('Durée audio non prise en charge.')
 const len=Math.floor(duration/5),env=new Float32Array(len)
 let low=0,prev=0,lastA=0,lastB=0,lastC=0,peak=0
 for(let j=0,s=0;j<len;j++){
   const end=Math.round((j+1)*rate/200)
   let a=0,b=0,c=0
   for(;s<end;s++){
     const x=samples[s];low+=.036*(x-low)
     a+=low*low;b+=x*x;c+=(x-prev)**2;prev=x
   }
   a=Math.sqrt(a);b=Math.sqrt(b);c=Math.sqrt(c)
   const val=1.6*Math.max(0,a-lastA)+Math.max(0,b-lastB)+1.4*Math.max(0,c-lastC)
   env[j]=val;peak=Math.max(peak,val)
   lastA=lastA*.53+a*.47;lastB=lastB*.53+b*.47;lastC=lastC*.53+c*.47
 }
 if(peak<.0001)throw new Error('Aucune pulsation audible.')
 const sm=new Float32Array(len)
 for(let j=2;j<len-2;j++)sm[j]=(env[j-2]+env[j+2]+2*(env[j-1]+env[j+1])+3*env[j])/9
 const corr=[]
 for(let lag=65;lag<=516;lag++){
   let sum=0
   for(let j=lag;j<len;j++)sum+=sm[j]*sm[j-lag]
   corr[lag]=sum/Math.max(1,len-lag)
 }
 let best=-1,period=100
 for(let k=71;k<=171;k++){
   const val=(corr[k]+.58*corr[k*2]+.33*corr[k*3])*(1-.075*Math.abs(Math.log2(k/110)))
   if(val>best){best=val;period=k}
 }
 const zoom=period*3
 const shift=.5*(corr[zoom-1]-corr[zoom+1])/(corr[zoom-1]+corr[zoom+1]-2*corr[zoom])
 if(Number.isFinite(shift)&&Math.abs(shift)<2)period+=shift/3
 let first=0
 while(first<len&&sm[first]<peak*.05)first++
 let phase=first,max=-1
 for(let off=0;off<Math.round(period);off++){
   let weight=0
   for(let j=0;j<28;j++)weight+=sm[Math.round(first+off+j*period)]||0
   if(weight>max){max=weight;phase=first+off}
 }
 const beats=[]
 let drift=0
 for(let i=phase;i<len-48;i+=period+drift){
   let k=Math.round(i),at=k,top=0
   for(let p=Math.max(0,k-13);p<=k+13;p++){
     const val=sm[p]*(1-Math.abs(p-k)/18)
     if(val>top){top=val;at=p}
   }
   if(top<peak*.014)at=k
   drift=.7*drift+.08*(at-k)
   const position=5*at
   if(position<duration-220&&(!beats.length||position-beats.at(-1)>=280))beats.push(position)
   i+=.38*(at-i)
 }
 if(beats.length<3)throw new Error('Pulsation trop courte.')
 return {duration,bpm:Math.round(12000/period),beats}
}
