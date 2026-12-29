const $=id=>document.getElementById(id)
const box=$('pairBox'),code=$('pairCode'),message=$('pairMessage')
let expiry
function clear(){
  clearTimeout(expiry)
  code.value=''
  box.hidden=true
}
async function change(action){
  if(action==='revoke'&&!confirm('Arrêter les futures publications de tous tes PC et annuler les codes en attente ? Les vidéos publiées seront conservées.'))return
  clear()
  $('pairPC').disabled=$('revokePC').disabled=true
  message.textContent='Vérification du compte administrateur…'
  try {
    const response=await fetch('/api/vr/cinema/device',{method:'POST',cache:'no-store',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action})})
    if(response.status===401||response.status===403){
      message.textContent='Connecte-toi comme administrateur dans le CRM, puis reviens dans cet onglet.'
      return
    }
    const data=await response.json()
    if(!response.ok)throw Error(data.error||'Demande impossible.')
    if(action==='revoke'){
      message.textContent='Accès PC et codes révoqués. Les vidéos publiées restent accessibles.'
      return
    }
    if(!/^nw-pair-[A-Za-z0-9_-]{43}$/.test(data.code))throw Error('Code indisponible.')
    code.value=data.code
    box.hidden=false
    message.textContent='Copie le code dans NOWIS sur ce PC uniquement. Ne le partage pas.'
    expiry=setTimeout(()=>{clear();message.textContent='Le code a expiré.'},600000)
  } catch(e) {
    message.textContent=e instanceof TypeError?'Connexion au site impossible. Réessaie.':e.message
  }finally{$('pairPC').disabled=$('revokePC').disabled=false}
}
$('pairPC').onclick=()=>change('pair')
$('revokePC').onclick=()=>change('revoke')
$('copyPC').onclick=async()=>{
  try {
    await navigator.clipboard.writeText(code.value)
    message.textContent='Code copié. Colle-le dans NOWIS Vidéothèque avec Ctrl + V.'
  } catch {
    code.type='text';code.select()
    message.textContent='Utilise Ctrl + C pour copier le code sélectionné.'
    setTimeout(()=>{code.type='password'},20000)
  }
}
addEventListener('pagehide',clear)
