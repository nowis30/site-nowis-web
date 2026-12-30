// Mobile WebViews vary in their support for AbortSignal.timeout.
export async function fetchWithLimit(url,options={},timeout=25000){
 const control=new AbortController()
 const timer=setTimeout(()=>control.abort(),timeout)
 try{
   const response=await fetch(url,{...options,signal:control.signal})
   if(options.method==='POST')return {ok:response.ok,status:response.status,data:await response.json()}
   if(!response.ok||/html|text|json|xml/i.test(response.headers.get('content-type')||''))throw new Error('Réponse audio invalide')
   const bytes=await response.arrayBuffer()
   if(bytes.byteLength<1024)throw new Error('Fichier audio incomplet')
   return bytes
 }finally{clearTimeout(timer)}
}
