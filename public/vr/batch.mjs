// No local path is sent to the server. Resolve against the whole catalog,
// including online entries, so a repeat run never relabels an existing copy.
const plain=s=>s.normalize('NFKD').toLowerCase().replace(/œ/g,'oe').replace(/æ/g,'ae')
  .replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const key=s=>plain(s).replaceAll(' ','')
const seconds=t=>/^\d+:[0-5]\d(:[0-5]\d)?$/.test(t)?t.split(':').reduce((a,n)=>60*a+Number(n),0):NaN
function fileKeys(name){
  const stem=name.replace(/\.mp4$/i,'').trim()
  const cleaned=stem.replace(/\s*\(\d{1,3}\)$/,'').replace(/^\s*\d{1,3}\s*[-._]\s*/,'')
  const label=plain(cleaned)
    .replace(/^(?:nowis morin|morin nowis|nowis|piste \d+) /,'')
    .replace(/(?: (?:nowis morin|nowis|videoclip|video clip|video officielle|official video|clip officiel|clip|version finale|final|revid|1080p|720p|4k|hd|full hd|copie|mp4))+$/,'')
  return new Set([key(stem),key(cleaned),key(label)].filter(Boolean))
}
function aliases(title){
  const base=title.split('|')[0].replace(/\s*\([^()]+\)\s*$/,'').split(/\s*:\s*/)[0].trim()
  const short=plain(base).replace(/^chanson /,'').replace(/ nowis$/,'')
  return new Set([key(base),key(short)].filter(k=>k.length>=8))
}
export function prepareBatch(catalog,sources,online){
  const entries=catalog.map(v=>({v,key:key(v.title),aliases:aliases(v.title),seconds:seconds(v.duration)}))
  const groups=new Map(),unknown=[],skipped=[],duplicates=new Set()
  sources.forEach((list,source)=>{
    for(const file of list){
      if(!/\.mp4$/i.test(file.name))continue
      const row={source,file}
      const stem=file.name.slice(0,-4).trim()
      const ids=entries.filter(e=>stem.includes(e.v.id))
      const names=fileKeys(file.name)
      let rank=3,found=ids
      if(ids.length>1){unknown.push(row);continue}
      if(!ids.length){
        rank=2
        found=entries.filter(e=>e.key.length>=4&&names.has(e.key))
        if(!found.length){
          rank=1
          found=entries.filter(e=>[...e.aliases].some(alias=>names.has(alias)))
        }
      }
      if(!found.length){unknown.push(row);continue}
      if(found.some(e=>online.has(e.v.id))){skipped.push(row);continue}
      if(found.length>1){
        const ref=found[0]
        if(!found.every(e=>e.key===ref.key&&Math.abs(e.seconds-ref.seconds)<=1)){
          unknown.push(row);continue
        }
        for(const e of found.slice(1))duplicates.add(e.v.id)
      }
      const first=found[0]
      if(!groups.has(first.v.id))groups.set(first.v.id,{video:first.v,rows:[]})
      groups.get(first.v.id).rows.push({...row,rank,seconds:first.seconds,short:first.key.length<6})
    }
  })
  return {groups,unknown,skipped,duplicates}
}

export async function bestCopy(rows,inspect,limit,stopped=()=>false){
  const candidates=[],notes=new Map()
  for(const row of rows){
    if(stopped())break
    const {file,rank,seconds,short}=row
    if(file.size<4096||file.size>limit){notes.set(file,'Taille hors limites.');continue}
    let meta
    try{meta=await inspect(file)}catch{meta=null}
    if(!Number.isFinite(meta?.duration)||meta.duration<=0||!meta.pixels||!Number.isFinite(seconds)){
      notes.set(file,'Vidéo illisible ou inaccessible dans OneDrive.');continue
    }
    const diff=Math.abs(meta.duration-seconds)
    const threshold=rank===3?30:short?3:rank===1?5:Math.min(15,Math.max(5,seconds*.06))
    if(diff>threshold){notes.set(file,'Durée différente du catalogue ('+Math.round(meta.duration)+' s au lieu de '+seconds+' s).');continue}
    candidates.push({...row,diff,pixels:meta.pixels})
  }
  // Prefer a stable ID, then the closest run time and highest resolution.
  candidates.sort((a,b)=>b.rank-a.rank||Math.round(a.diff)-Math.round(b.diff)||b.pixels-a.pixels||
    b.file.size-a.file.size||a.source-b.source||a.file.name.localeCompare(b.file.name))
  return {choice:candidates[0],notes}
}
