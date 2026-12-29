import {readSources,exactMatch,duration,transfer} from './transfer.mjs'
import {groupFiles} from './match.mjs'
const $=id=>document.getElementById(id)
const el=(tag,s,css='')=>{const n=document.createElement(tag);n.textContent=s;n.className=css;return n}
const files=[[],[]],assigned=new Map(),chosen=new Map(),online=new Set()
let videos=[],groups=new Map(),limit=0,busy=false
const size=n=>n>=1073741824&&n%1073741824===0?(n/1073741824)+' Go':n<1048576?Math.ceil(n/1024)+' ko':(n/1048576).toLocaleString('fr-CA',{maximumFractionDigits:1})+' Mo'
const path=row=>'Dossier '+(row.source+1)+' · '+(row.file.webkitRelativePath||row.file.name)+' · '+size(row.file.size)
const usable=row=>row.file.size>=4096&&row.file.size<=limit
function update(){
  $('launch').disabled=busy||!limit||!window.showDirectoryPicker
  if(!window.showDirectoryPicker)$('result').textContent='Utilise Chrome ou Edge sur ton PC pour le mode automatique. Le mode manuel reste accessible ci-dessous.'
  $('send').textContent='Publier la sélection ('+chosen.size+')'
  $('send').disabled=busy||!chosen.size||!limit
  $('unique').disabled=busy||!groups.size||!limit
  $('none').disabled=busy||!chosen.size
  for(let i=0;i<2;i++)$('pick'+i).disabled=busy
}
function preview(row){
  const dlg=$('preview'),v=dlg.querySelector('video')
  dlg.querySelector('h3').textContent=path(row)
  v.src=URL.createObjectURL(row.file)
  dlg.onclose=()=>{v.pause();URL.revokeObjectURL(v.src);v.removeAttribute('src');v.load()}
  dlg.showModal()
}
function button(label,action){
  const b=el('button',label,'outline');b.onclick=action;b.disabled=busy;return b
}
// Optional local hints in the URL fragment. Remove them before any API calls.
const hints=new URLSearchParams(location.hash.slice(1)).getAll('dossier').slice(0,2)
if(location.hash)history.replaceState(null,'',location.pathname)
hints.forEach((value,i)=>{
  if(!/^[a-z]:\\[^<>|?*"\x00-\x1F:]{1,256}$/i.test(value))return
  const hint=el('p',value,'path')
  const copy=button('Copier le chemin',async()=>{
    try{await navigator.clipboard.writeText(value);copy.textContent='Chemin copié'}
    catch{copy.textContent='Sélectionne le chemin ci-dessus'}
  })
  $('pick'+i).before(hint,copy,' ')
})
function render(){
  const {groups:found,other}=groupFiles(files,videos)
  for(const row of other){
    const id=assigned.get(row.file)
    if(!id)continue
    if(!found.has(id))found.set(id,[])
    found.get(id).push(row)
  }
  groups=found
  const absent=videos.filter(v=>!groups.has(v.id)&&!online.has(v.id))
  const duplicate=[...groups.values()].filter(rows=>rows.length>1).length
  $('summary').textContent=groups.size+' titres reconnus sur '+videos.length+' · '+duplicate+' avec plusieurs fichiers · '+online.size+' en ligne en VR'
  $('matches').replaceChildren()
  for(const v of videos){
    const rows=groups.get(v.id)
    if(!rows)continue
    const card=el('article','')
    card.append(el('h3',v.title+' · '+v.duration))
    if(online.has(v.id))card.append(el('p','Déjà publié · aucun remplacement'))
    else if(rows.length>1)card.append(el('p','Plusieurs fichiers. Vérifie les aperçus et choisis une seule version.','bad'))
    for(const row of rows){
      const label=el('label',''),box=el('input','')
      box.type='checkbox';box.checked=chosen.get(v.id)===row.file
      box.disabled=busy||online.has(v.id)||!usable(row)
      box.onchange=()=>{
        if(box.checked)chosen.set(v.id,row.file);else chosen.delete(v.id)
        card.querySelectorAll('input').forEach(input=>{if(input!==box)input.checked=false})
        update()
      }
      label.append(box,el('span',path(row),'file'))
      card.append(label,button('Aperçu',()=>preview(row)))
      if(limit&&!usable(row))card.append(el('p','Taille non admise. Maximum '+size(limit)+'.','bad'))
      if(assigned.has(row.file))card.append(button('Retirer l’association',()=>{assigned.delete(row.file);chosen.delete(v.id);render()}))
    }
    $('matches').append(card)
  }
  const unmatched=other.filter(r=>!assigned.has(r.file))
  $('unknown').hidden=!unmatched.length
  $('unknown').querySelector('summary').textContent=unmatched.length+' fichiers à associer manuellement'
  const box=$('unknown').querySelector('div');box.replaceChildren()
  for(const row of unmatched){
    const select=el('select','');select.disabled=busy
    select.setAttribute('aria-label','Associer '+row.file.name)
    select.add(new Option('Choisir le titre YouTube…',''))
    for(const v of videos)if(!online.has(v.id))select.add(new Option(v.title,v.id))
    select.onchange=()=>{if(select.value){chosen.delete(select.value);assigned.set(row.file,select.value);render()}}
    box.append(el('p',path(row),'file'),select,button('Aperçu',()=>preview(row)))
  }
  $('missing').hidden=!absent.length
  $('missing').querySelector('summary').textContent=absent.length+' titres sans original associé'
  $('missing').querySelector('div').replaceChildren(...absent.map(v=>el('p',v.title)))
  update()
}
for(let i=0;i<2;i++){
  const input=$('files'+i)
  $('pick'+i).onclick=()=>{input.value='';input.click()}
  input.onchange=()=>{
    if(!input.files.length||busy)return
    files[i].forEach(f=>assigned.delete(f))
    files[i]=Array.from(input.files).filter(f=>/\.mp4$/i.test(f.name))
    $('status'+i).textContent=files[i].length+' MP4 · autres fichiers ignorés ('+(input.files.length-files[i].length)+')'
    chosen.clear();$('current').textContent='';render()
  }
}
$('none').onclick=()=>{chosen.clear();render()}
$('unique').onclick=()=>{
  for(const [id,rows] of groups)if(!online.has(id)&&rows.length===1&&usable(rows[0])&&!assigned.has(rows[0].file))chosen.set(id,rows[0].file)
  render()
}
async function post(body){
  const response=await fetch('/api/vr/cinema',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if([401,403].includes(response.status))throw Error('Ouvre Connexion administrateur, connecte-toi au CRM, puis reviens dans cet onglet.')
  const data=await response.json()
  if(!response.ok)throw Object.assign(Error(data.error||'Dépôt interrompu.'),{status:response.status})
  return data
}
async function publishOne(id,file,state){
  const report=message=>{$('current').textContent=state+' · '+size(file.size)+' · '+message}
  report('Préparation…')
  await transfer(id,file,post,report)
  chosen.delete(id)
  online.add(id)
}
let stop=false
$('stop').onclick=()=>{stop=true;$('stop').disabled=true}
$('launch').onclick=async()=>{
  if(busy||!limit)return
  busy=true;stop=false;render()
  $('stop').hidden=false;$('stop').disabled=false
  const result=$('result')
  result.textContent=''
  $('current').textContent=''
  let count=0,review=0
  try{
    const parent=await window.showDirectoryPicker({mode:'read',id:'nowis-video',startIn:'videos'})
    const status=await fetch('/api/vr/cinema?admin=1',{cache:'no-store'})
    if([401,403].includes(status.status))throw Error('Connecte-toi via Connexion administrateur, puis reviens dans cet onglet.')
    if(!status.ok)throw Error('Catalogue indisponible. Réessaie dans quelques instants.')
    for(const id of (await status.json()).ids)online.add(id)
    result.textContent='Lecture des deux dossiers sur ce PC…'
    const sources=await readSources(parent,()=>stop)
    chosen.clear();assigned.clear()
    sources.forEach((list,i)=>{
      files[i]=list
      $('status'+i).textContent=list.length+' MP4'
    })
    render()
    review=groupFiles(files,videos).other.length
    const candidates=videos.filter(v=>groups.has(v.id)&&!online.has(v.id))
    for(const [i,v] of candidates.entries()){
      if(stop)break
      const rows=groups.get(v.id)
      const state=(i+1)+' / '+candidates.length+' · '+v.title
      result.textContent=state+' · contrôle local'
      if(rows.length!==1||!usable(rows[0])||!exactMatch(v,rows[0].file,await duration(rows[0].file))){
        review+=rows.length
        continue
      }
      if(stop)break
      result.textContent='Publication en cours · '+v.title
      try{await publishOne(v.id,rows[0].file,state);count++}
      catch(e){if(e.status!==409)throw e;online.add(v.id)}
    }
    result.textContent=(stop?'Arrêt demandé. ':'Terminé. ')+count+(count===1?' vidéo publiée':' vidéos publiées')+' · '+review+(review===1?' fichier':' fichiers')+' à vérifier en mode manuel.'
  }catch(e){
    result.textContent=count+(count===1?' vidéo publiée. ':' vidéos publiées. ')+(e.name==='AbortError'?'Sélection ou analyse annulée.':e.name==='NotReadableError'?'Vérifie la disponibilité des originaux dans OneDrive.':e.message)
  }finally{
    $('current').textContent='';busy=false;$('stop').hidden=true;render()
  }
}
$('send').onclick=async()=>{
  if(!chosen.size||busy)return
  const total=chosen.size
  const titles=videos.filter(v=>chosen.has(v.id)).map(v=>v.title)
  if(!confirm('Rendre publiques sur NOWIS les '+total+' vidéos sélectionnées ? Vérifie les droits et chaque version avant de confirmer.\n\n'+titles.slice(0,10).join('\n')+(total>10?'\n…':'')))return
  busy=true;render()
  let count=0
  try{
    for(const [id,file] of [...chosen]){
      const state=(count+1)+' / '+total+' · '+videos.find(v=>v.id===id).title
      await publishOne(id,file,state)
      count++
    }
    $('current').textContent=count+(count===1?' vidéo publiée':' vidéos publiées')+'. Recharge le salon dans le casque dans une minute.'
  }catch(e){$('current').textContent=count+' sur '+total+' publiées. '+e.message}
  finally{busy=false;render()}
}
try{
  const res=await fetch('/vr/clips.json')
  videos=(await res.json()).videos
  const status=await fetch('/api/vr/cinema',{cache:'no-store'}).catch(()=>null)
  if(status?.ok){const data=await status.json();limit=data.limit;$('capacity').textContent+=' · Maximum '+size(limit)+' par vidéo';data.ids.forEach(id=>online.add(id))}
  else $('notice').textContent='Comparaison locale disponible. Publication indisponible tant que le stockage ne répond pas.'
  render()
}catch{$('summary').textContent='Catalogue indisponible. Recharge cette page.'}
