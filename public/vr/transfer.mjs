import {normalize} from './match.mjs'

export async function readSources(parent, stopped, unreadable=()=>{}) {
  const roots = []
  try {
    const usb = await parent.getDirectoryHandle('USB_16GB')
    roots.push(await usb.getDirectoryHandle('vidéo'), await parent.getDirectoryHandle('vidéo'))
  } catch {
    throw Error('Choisis le dossier Vidéos de OneDrive qui contient USB_16GB et vidéo. Aucun envoi effectué.')
  }
  const sources = [[], []]
  async function visit(dir, files) {
    for await (const item of dir.values()) {
      if (stopped()) throw new DOMException('Arrêt', 'AbortError')
      if (item.kind === 'directory') await visit(item, files)
      else if (/\.mp4$/i.test(item.name)) {
        try { files.push(await item.getFile()) } catch { unreadable(item.name) }
      }
    }
  }
  // Finish both scans before allowing any public uploads.
  for (const [index, root] of roots.entries()) await visit(root, sources[index])
  return sources
}

export function exactMatch(video, file, seconds) {
  const base = file.name.replace(/\.mp4$/i, '').trim()
  const key = normalize(video.title)
  const exactId = base === video.id || base.endsWith('[' + video.id + ']')
  if (!exactId && (key.length < 6 || normalize(base) !== key)) return false
  if (!/^\d+:[0-5]\d(:[0-5]\d)?$/.test(video.duration)) return false
  const expected = video.duration.split(':').reduce((n, v) => n*60 + Number(v), 0)
  return Number.isFinite(seconds) && seconds > 0 && Math.abs(seconds - expected) <= 3
}

export const duration=async file=>(await metadata(file)).duration
export function metadata(file) {
  return new Promise(resolve => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    const timer = setTimeout(() => finish(NaN), 45000)
    function finish(seconds) {
      clearTimeout(timer)
      video.onloadedmetadata = video.onerror = null
      const width=video.videoWidth,height=video.videoHeight,pixels=width*height
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
      resolve({duration:seconds,pixels,width,height})
    }
    video.preload = 'metadata'
    video.onloadedmetadata = () => finish(video.videoWidth && video.videoHeight ? video.duration : NaN)
    video.onerror = () => finish(NaN)
    video.src = url
  })
}

function put(url, body, progress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', url)
    request.setRequestHeader('Content-Type', 'video/mp4')
    request.timeout = 1800000
    request.upload.onprogress = e => progress(e.loaded)
    request.ontimeout = request.onerror = () => reject(Error('Connexion au stockage interrompue.'))
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve()
      else reject(Object.assign(Error('Stockage indisponible ('+request.status+').'), {status:request.status}))
    }
    request.send(body)
  })
}

export async function transfer(id, file, post, progress, send = put, wait = ms => new Promise(resolve=>setTimeout(resolve,ms))) {
  const draft = {id, size:file.size}
  const {storageKey,intent,uploadId,uploadUrl,urls,partSize} = await post({...draft,action:'prepare',multipart:true})
  const receipt = {...draft,storageKey,intent,uploadId}
  try {
    const targets = uploadId ? urls : [uploadUrl]
    const chunk = uploadId ? partSize : file.size
    if (!Number.isSafeInteger(chunk) || chunk <= 0 || targets.length !== Math.ceil(file.size/chunk) || !targets.every(Boolean)) {
      throw Error('Transfert mal préparé. Recharge cette page.')
    }
    for (const [index,url] of targets.entries()) {
      const start = index * chunk
      const body = file.slice(start, start+chunk, 'video/mp4')
      const part = targets.length > 1 ? ' · bloc '+(index+1)+'/'+targets.length : ''
      for (let attempt=1; ; attempt++) {
        try {
          const report = bytes => progress(Math.floor(100*(start+bytes)/file.size)+' %'+part)
          report(0)
          await send(url,body,report)
          report(body.size)
          break
        } catch (error) {
          if (attempt >= 4 || (error.status < 500 && ![408,429].includes(error.status))) throw error
          progress('Nouvel essai '+attempt+'/3'+part)
          await wait(2000 * 2**(attempt-1))
        }
      }
    }
  } catch (error) {
    if (uploadId) await post({...receipt,action:'abort'}).catch(()=>{})
    throw error
  }
  progress('Vérification et publication…')
  await post({...receipt,action:'publish'})
}
