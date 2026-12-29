export const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')
export function findVideo(name,videos){
  const title=name.replace(/\.mp4$/i,'')
  const ids=videos.filter(v=>title.includes(v.id))
  if(ids.length)return ids.length===1?ids[0].id:''
  const key=normalize(title.replace(/^\s*\d{1,3}\s*[.\-_]\s+/,'').replace(/\s*\(\d+\)$/,''))
  const candidates=videos.filter(v=>normalize(v.title)===key)
  return key&&candidates.length===1?candidates[0].id:''
}
export function groupFiles(sources,videos){
  const groups=new Map()
  const other=[]
  sources.forEach((files,source)=>{
    for(const file of files){
      if(!/\.mp4$/i.test(file.name))continue
      const id=findVideo(file.name,videos)
      const row={source,file}
      if(!id){other.push(row);continue}
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push(row)
    }
  })
  return {groups,other}
}
