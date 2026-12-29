import {readSources,metadata,transfer} from './transfer.mjs?v=6'
import {prepareBatch,bestCopy} from './batch.mjs?v=7'
import {normalize} from './match.mjs'
const $=id=>document.getElementById(id)
const el=(tag,s,css='')=>{const n=document.createElement(tag);n.textContent=s;n.className=css;return n}
const files=[[],[]],assigned=new Map(),chosen=new Map(),online=new Set()
let imports=[],videos=[],groups=new Map(),limit=0,busy=false
const size=n=>n>=1073741824&&n%1073741824===0?(n/1073741824)+' Go':n<1048576?Math.ceil(n/1024)+' ko':(n/1048576).toLocaleString('fr-CA',{maximumFractionDigits:1})+' Mo'
const path=row=>(row.source===-1?'MP4 choisi · ':'Dossier '+(row.source+1)+' · ')+(row.file.webkitRelativePath||row.file.name)+' · '+size(row.file.size)
const usable=row=>!issue(row)
function update(){
  $('launch').disabled=busy||!limit||!window.showDirectoryPicker
  $('loaded').hidden=!files.some(list=>list.length)
  $('loaded').disabled=busy||!limit
  $('fallback').hidden=!!window.showDirectoryPicker
  $('send').textContent='Publier la sélection ('+chosen.size+')'
  $('send').disabled=busy||!chosen.size||!limit
  $('unique').disabled=busy||![...groups].some(([id,rows])=>videos.some(v=>v.id===id)&&!online.has(id)&&rows.length===1&&usable(rows[0]))
  $('none').disabled=busy||!chosen.size
  $('actions').hidden=!chosen.size&&$('unique').disabled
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
const direct=new Map(),reviewNotes=new Map()
let target=null,unmatched=[]
const searchKey=s=>normalize(s.replace(/œ/gi,'oe'))
const stats=()=>{
  const base=videos.filter(v=>online.has(v.id)).length
  const extra=online.size-base
  return {base,extra,summary:base+' en ligne sur '+videos.length+(extra?' + '+extra+' hors catalogue':'')}
}
const caption=v=>v.title+' · '+v.duration+(videos.some(w=>w.id!==v.id&&searchKey(w.title)===searchKey(v.title))?' · '+v.id:'')
function issue(row){
  if(row.file.size<4096)return 'Fichier vide ou incomplet. Choisis un autre MP4.'
  if(limit&&row.file.size>limit)return 'Ce fichier dépasse la limite de '+size(limit)+'. Choisis un MP4 plus petit.'
  return ''
}
function applyFilter(){
  const key=searchKey($('search').value)
  let shown=0
  for(const item of $('matches').children){
    item.hidden=!item.dataset.key.includes(key)
    if(!item.hidden)shown++
  }
  $('empty').hidden=shown>0
  $('unique').textContent=key?'Cocher les résultats uniques':'Cocher les fichiers uniques'
}
$('search').oninput=applyFilter
function attach(v,row,local=false){
  if(!v||busy||online.has(v.id))return
  if(!/\.mp4$/i.test(row.file.name)){alert('Choisis un fichier MP4.');return}
  if(issue(row)){alert(issue(row));return}
  if(local)direct.set(v.id,row)
  else assigned.set(row.file,v.id)
  chosen.set(v.id,row.file)
  if($('choose').open)$('choose').close()
  if(!searchKey(v.title+' '+v.id).includes(searchKey($('search').value)))$('search').value=''
  render()
  document.getElementById('song-'+v.id)?.scrollIntoView({block:'center'})
}
function browse(){
  $('direct').value=''
  $('direct').click()
}
$('direct').onchange=()=>{
  const file=$('direct').files[0]
  if(file)attach(target,{file,source:-1},true)
}
$('browse').onclick=browse
$('close').onclick=()=>$('choose').close()
function listChoices(){
  const key=searchKey($('fileSearch').value)
  const title=searchKey(target.title)
  const list=$('choices')
  list.replaceChildren()
  const rank=row=>{
    const k=searchKey(row.file.name.slice(0,-4))
    return k===title?2:k.length>=5&&(title.includes(k)||k.includes(title))?1:0
  }
  for(const row of unmatched.filter(r=>searchKey(r.file.name).includes(key)).sort((a,b)=>rank(b)-rank(a))){
    const item=el('div','','row')
    const pick=button('Choisir et cocher',()=>attach(target,row))
    pick.disabled=!!issue(row)
    item.append(el('p',path(row),rank(row)?'mint':'file'),pick,button('Aperçu',()=>preview(row)))
    if(issue(row))item.append(el('p',issue(row),'bad'))
    list.append(item)
  }
  if(!list.childElementCount)list.append(el('p','Aucun fichier disponible avec ce nom.'))
}
$('fileSearch').oninput=listChoices
function choose(v){
  if(busy||online.has(v.id))return
  target=v
  if(!unmatched.length){browse();return}
  $('chooseTitle').textContent=caption(v)
  $('fileSearch').value=''
  listChoices()
  $('choose').showModal()
}
function render(){
  const plan=prepareBatch(videos,files,online,imports)
  const found=new Map(),other=[...plan.unknown]
  for(const [id,{rows}] of plan.groups){
    const eligible=rows.filter(row=>!reviewNotes.has(row.file))
    if(eligible.length)found.set(id,eligible)
    other.push(...rows.filter(row=>reviewNotes.has(row.file)))
  }
  for(const row of other){
    const id=assigned.get(row.file)
    if(!id)continue
    if(!found.has(id))found.set(id,[])
    found.get(id).push(row)
  }
  for(const [id,row] of direct){
    if(!found.has(id))found.set(id,[])
    found.get(id).push(row)
  }
  groups=found
  unmatched=other.filter(r=>!assigned.has(r.file))
  for(const [id,file] of chosen){
    if(online.has(id)||!groups.get(id)?.some(row=>row.file===file&&!issue(row)))chosen.delete(id)
  }
  const pending=videos.filter(v=>!online.has(v.id))
  const ready=[...groups].filter(([id,rows])=>!online.has(id)&&rows.some(row=>!issue(row)))
  const published=videos.filter(v=>online.has(v.id))
  if(limit)$('pending').textContent=pending.length+' entrées restantes sur '+videos.length+(stats().extra?' · '+stats().extra+' hors catalogue en ligne':'')
  $('summary').textContent=stats().summary+' · '+pending.length+' à publier · '+ready.length+' MP4 associés, ajouts inclus · '+plan.skipped.length+' fichiers déjà en ligne'
  const additional=imports.filter(v=>online.has(v.id))
  $('done').hidden=!online.size
  $('done').querySelector('summary').textContent='Déjà en ligne ('+online.size+') · aucun remplacement'
  $('done').querySelector('div').replaceChildren(...published.map(v=>el('p','✓ '+caption(v),'mint')),...additional.map(v=>el('p','✓ '+v.title+' · hors catalogue','mint')))
  $('help').textContent=busy?'Transfert en cours. Les cases seront disponibles à la fin de l’opération.':
    unmatched.length?unmatched.length+' MP4 à vérifier. Les autres titres reconnus sont traités automatiquement.':''
  $('matches').replaceChildren()
  for(const v of [...pending].sort((a,b)=>Number(groups.has(b.id))-Number(groups.has(a.id)))){
    const rows=groups.get(v.id)||[]
    const card=el('article','')
    card.id='song-'+v.id
    card.dataset.key=searchKey(v.title+' '+v.id)
    card.classList.toggle('selected',chosen.has(v.id))
    if(!rows.length){
      const label=el('label',''),pick=el('input','')
      pick.type='checkbox';pick.disabled=busy
      pick.onclick=e=>{e.preventDefault();choose(v)}
      label.append(pick,el('strong',caption(v)))
      card.append(label,button('Choisir le MP4',()=>choose(v)))
    }else{
      card.append(el('h3',caption(v)))
      if(rows.length>1)card.append(el('p','Plusieurs fichiers. Vérifie les aperçus et coche une seule version.','bad'))
      for(const row of rows){
        const label=el('label',''),box=el('input','')
        box.type='checkbox';box.checked=chosen.get(v.id)===row.file
        box.disabled=busy||!!issue(row)
        box.onchange=()=>{
          if(box.checked)chosen.set(v.id,row.file);else chosen.delete(v.id)
          card.querySelectorAll('input').forEach(input=>{if(input!==box)input.checked=false})
          card.classList.toggle('selected',chosen.has(v.id))
          update()
        }
        label.append(box,el('span',path(row),'file'))
        const actions=el('div','','row')
        actions.append(button('Aperçu',()=>preview(row)))
        if(assigned.has(row.file)||row.source===-1){
          actions.append(button('Retirer l’association',()=>{
            if(row.source===-1)direct.delete(v.id);else assigned.delete(row.file)
            if(chosen.get(v.id)===row.file)chosen.delete(v.id)
            render()
          }))
        }
        card.append(label,actions)
        const note=issue(row)||reviewNotes.get(row.file)
        if(note)card.append(el('p',note,'bad'))
      }
      card.append(button('Choisir un autre MP4',()=>choose(v)))
    }
    $('matches').append(card)
  }
  $('unknown').hidden=!unmatched.length
  $('unknown').querySelector('summary').textContent=unmatched.length+' MP4 sans titre associé'
  const box=$('unknown').querySelector('div');box.replaceChildren()
  for(const row of unmatched){
    const select=el('select','');select.disabled=busy||!!issue(row)
    select.setAttribute('aria-label','Associer '+row.file.name)
    select.add(new Option('Choisir le titre et le cocher…',''))
    for(const v of pending)select.add(new Option(caption(v),v.id))
    select.onchange=()=>{if(select.value)attach(videos.find(v=>v.id===select.value),row)}
    box.append(el('p',path(row),'file'),select,button('Aperçu',()=>preview(row)))
    const msg=issue(row)||reviewNotes.get(row.file)
    if(msg)box.append(el('p',msg,'bad'))
  }
  applyFilter()
  update()
}
for(let i=0;i<2;i++){
  const input=$('files'+i)
  $('pick'+i).onclick=()=>{input.value='';input.click()}
  input.onchange=()=>{
    if(!input.files.length||busy)return
    files[i].forEach(f=>{assigned.delete(f);reviewNotes.delete(f)})
    files[i]=Array.from(input.files).filter(f=>/\.mp4$/i.test(f.name))
    $('status'+i).textContent=files[i].length+' MP4 · autres fichiers ignorés ('+(input.files.length-files[i].length)+')'
    $('current').textContent='';render()
  }
}
$('none').onclick=()=>{chosen.clear();render()}
$('unique').onclick=()=>{
  for(const [id,rows] of groups)if(videos.some(v=>v.id===id)&&!online.has(id)&&rows.length===1&&usable(rows[0])&&!document.getElementById('song-'+id)?.hidden)chosen.set(id,rows[0].file)
  render()
}
async function post(body){
  const response=await fetch('/api/vr/cinema',{method:'POST',signal:AbortSignal.timeout(150000),headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if([401,403].includes(response.status))throw Object.assign(Error('Ouvre Connexion administrateur, connecte-toi au CRM, puis reviens dans cet onglet.'),{status:response.status})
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
$('launch').onclick=()=>batch(false)
$('loaded').onclick=()=>batch(true)
async function batch(reuse){
  if(busy||!limit)return
  if(chosen.size&&!confirm('La reprise automatique effacera ta sélection manuelle. Continuer ?'))return
  busy=true;stop=false;render()
  $('stop').hidden=false;$('stop').disabled=false
  const result=$('result'),report=$('report'),details=report.querySelector('div')
  details.replaceChildren();report.hidden=true
  function note(name,reason){
    details.append(el('p',name+' · '+reason,'file'))
    report.hidden=false
  }
  result.textContent='';$('current').textContent=''
  let count=0,errors=0,review=0,copies=0
  try{
    const parent=reuse?null:await window.showDirectoryPicker({mode:'read',id:'nowis-video',startIn:'videos'})
    const status=await fetch('/api/vr/cinema?admin=1',{cache:'no-store'})
    if([401,403].includes(status.status))throw Error('Connecte-toi via Connexion administrateur, puis reviens dans cet onglet.')
    if(!status.ok)throw Error('Catalogue indisponible. Réessaie dans quelques instants.')
    const data=await status.json()
    imports=data.imports||[]
    for(const id of data.ids)online.add(id)
    result.textContent='Lecture des dossiers sur ce PC…'
    const sources=reuse?files:await readSources(parent,()=>stop,name=>{review++;note(name,'Fichier OneDrive inaccessible')})
    chosen.clear();assigned.clear();direct.clear();reviewNotes.clear()
    $('search').value=''
    sources.forEach((list,i)=>{
      files[i]=list
      $('status'+i).textContent=list.length+' MP4'
    })
    const plan=prepareBatch(videos,files,online,imports)
    const missing=videos.filter(v=>!online.has(v.id)&&!plan.groups.has(v.id)&&!plan.duplicates.has(v.id))
    const total=files[0].length+files[1].length
    const summary=el('p',total+' MP4 trouvés · '+plan.groups.size+' titres reconnus à vérifier par durée · '+plan.skipped.length+' fichiers déjà en ligne · '+plan.unknown.length+' non associés','mint')
    details.prepend(summary)
    report.hidden=false
    for(const {file,reason} of plan.unknown)note(file.name,reason||'Titre non reconnu ou ambigu, conservé sur le PC')
    review+=plan.unknown.length
    for(const id of plan.duplicates)if(!plan.groups.has(id))note(videos.find(v=>v.id===id).title,'Deux entrées du même titre, une seule publication sans identifiant distinct')
    for(const v of missing)note(v.title,'Aucun MP4 reconnu')
    render()
    let i=0
    for(const {video:v,rows} of plan.groups.values()){
      if(stop)break
      const state=(++i)+' / '+plan.groups.size+' · '+v.title
      result.textContent=state+' · comparaison des fichiers…'
      const {choice,notes}=await bestCopy(rows,metadata,limit,()=>stop)
      if(stop)break
      for(const [file,msg] of notes)reviewNotes.set(file,msg)
      if(!choice){
        review+=rows.length
        for(const [file,msg] of notes)note(file.name,msg)
        continue
      }
      copies+=rows.length-1
      const destination=choice.standalone||v
      if(online.has(destination.id))continue
      result.textContent='Publication en cours · '+destination.title
      try{
        await publishOne(destination.id,choice.file,i+' / '+plan.groups.size+' · '+destination.title)
        if(choice.standalone)note(destination.title,'Ajout hors catalogue')
        else if(choice.extra)note(choice.extra.title,'Associé à « '+v.title+' » selon le nom et la durée')
        count++
        $('pending').textContent=stats().summary+' · '+(videos.length-stats().base)+' entrées restantes'
      }catch(e){
        if(e.status===409){online.add(destination.id);continue}
        if([401,403,429].includes(e.status)||!navigator.onLine)throw e
        errors++
        note(destination.title,'Échec de l’envoi. '+e.message)
      }
    }
    result.textContent=(stop?'Arrêt demandé. ':'Terminé. ')+count+(count===1?' vidéo publiée':' vidéos publiées')+
      ' · '+online.size+' en ligne · '+copies+(copies===1?' copie écartée':' copies écartées')+
      ' · '+review+(review===1?' fichier à vérifier':' fichiers à vérifier')+' · '+errors+(errors===1?' échec.':' échecs.')
    result.textContent+=' '+(videos.length-stats().base)+' entrées restantes dans le catalogue initial.'
    if(stop)result.textContent+=' Reprends avec « Publier automatiquement les dossiers chargés ».'
    if(errors)result.textContent+=' Relance le transfert pour reprendre les titres manquants.'
  }catch(e){
    result.textContent=count+(count===1?' vidéo publiée. ':' vidéos publiées. ')+(e.name==='AbortError'?'Sélection ou analyse annulée.':e.name==='NotReadableError'?'Vérifie la disponibilité des originaux dans OneDrive.':e.message)
  }finally{
    $('current').textContent='';busy=false;$('stop').hidden=true;render()
  }
}
$('send').onclick=async()=>{
  if(!chosen.size||busy)return
  const total=chosen.size
  const titles=videos.filter(v=>chosen.has(v.id)).map(v=>caption(v)+' ← '+chosen.get(v.id).name)
  if(!confirm('Rendre publiques sur NOWIS les '+total+' vidéos sélectionnées ? Vérifie les droits et chaque version avant de confirmer.\n\n'+titles.slice(0,10).join('\n')+(total>10?'\n…':'')))return
  busy=true;render()
  let count=0,skipped=0
  try{
    for(const [id,file] of [...chosen]){
      const state=(count+skipped+1)+' / '+total+' · '+videos.find(v=>v.id===id).title
      try{await publishOne(id,file,state);count++}
      catch(e){
        if(e.status!==409)throw e
        online.add(id);chosen.delete(id);skipped++
      }
    }
    $('current').textContent=count+(count===1?' vidéo publiée':' vidéos publiées')+(skipped?' · '+skipped+' déjà en ligne':'')+'. Recharge le salon dans le casque dans une minute.'
  }catch(e){$('current').textContent=count+' sur '+total+' publiées. '+e.message}
  finally{busy=false;render()}
}
async function loadCatalog(){
  $('retry').disabled=true
  try{
    if(!videos.length){
      const res=await fetch('/vr/clips.json')
      if(!res.ok)throw Error()
      videos=(await res.json()).videos
    }
    const status=await fetch('/api/vr/cinema',{cache:'no-store'})
    if(!status.ok)throw Error()
    const data=await status.json()
    limit=data.limit
    imports=data.extras?.map(v=>({...v,files:[]}))||[]
    data.ids.forEach(id=>online.add(id))
    $('capacity').textContent='MP4 avec son intégré · H.264 et AAC recommandés · Maximum '+size(limit)+' par vidéo'
    $('notice').textContent=''
    $('retry').hidden=true
  }catch{
    $('notice').textContent=videos.length?'Stockage indisponible. Tu peux préparer tes choix et actualiser le catalogue avant de publier.':'Catalogue indisponible. Réessaie dans un instant.'
    $('retry').hidden=false
  }finally{
    $('retry').disabled=false
    if(videos.length)render()
    else $('summary').textContent=''
  }
}
$('retry').onclick=loadCatalog
await loadCatalog()
