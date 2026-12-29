// Index only complete pairs from the same publication attempt. Staging objects,
// unpaired posters and user-provided storage paths are never served.
export const autoId = /^auto-[a-f0-9]{64}$/;
export const safeTitle = (s: string) => s.length > 0 && s.length <= 140 && !/[\u0000-\u001f\u007f/\\]/.test(s);
export type PublishedClip = { key: string; poster?: string; title?: string; added?: number };

export function publicationFolder(id: string, title: string, attempt: string) {
  if (!autoId.test(id) || !safeTitle(title) || !/^[0-9a-f-]{36}$/.test(attempt)) throw Error('Invalid clip');
  return 'nowis-cinema/public-v1/' + id + '/' + attempt + '/' + Buffer.from(title).toString('base64url');
}

export function cinemaIndex(keys: string[], legacy: Set<string>) {
  const rows = new Map<string, PublishedClip>();
  const pairs = new Map<string, { id: string; clip: PublishedClip }>();
  for (const key of keys) {
    const old = /^nowis-cinema\/public-v1\/([\w-]{11})\/\d{4}\/\d{2}\/\d{13}-[0-9a-f-]{36}-film\.mp4$/.exec(key);
    if (old && legacy.has(old[1]) && !rows.has(old[1])) rows.set(old[1], { key });
    const part = /^(nowis-cinema\/public-v1\/(auto-[a-f0-9]{64})\/[0-9a-f-]{36}\/([\w-]{1,760}))\/\d{4}\/\d{2}\/(\d{13})-[0-9a-f-]{36}-(film\.mp4|poster\.jpg)$/.exec(key);
    if (!part) continue;
    const [, folder, id, encoded, stamp, file] = part;
    const title = Buffer.from(encoded, 'base64url').toString('utf8');
    if (!safeTitle(title) || Buffer.from(title).toString('base64url') !== encoded) continue;
    const pair = pairs.get(folder) ?? { id, clip: { key: '', title } as PublishedClip };
    if (file === 'film.mp4') {
      pair.clip.key = key;
      pair.clip.added = Number(stamp);
    } else pair.clip.poster = key;
    pairs.set(folder, pair);
  }
  // Concurrent identical uploads share one public ID. Keep the first complete pair.
  for (const {id, clip} of pairs.values()) {
    if (clip.key && clip.poster && (rows.get(id)?.added ?? Infinity) > clip.added!) rows.set(id,clip);
  }
  return rows;
}

export function newClips(rows: Map<string, PublishedClip>) {
  return [...rows].filter(([,v]) => v.poster && v.title)
    .sort((a,b) => b[1].added! - a[1].added!)
    .map(([id,v]) => ({id, title:v.title!}));
}

export function readPoster(value: string) {
  if (!value || value.length > 350000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const bytes = Buffer.from(value, 'base64');
  if (bytes.length < 100 || bytes.length > 256 * 1024 || bytes.readUInt16BE(0) !== 0xffd8 ||
      bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return null;
  // Only baseline/progressive JPEGs of the expected size.
  for (let pos=2; pos+9<bytes.length;) {
    if (bytes[pos] !== 255) return null;
    const marker=bytes[pos+1], len=bytes.readUInt16BE(pos+2);
    if (len<2 || pos+2+len>bytes.length || marker===0xda) return null;
    if (marker===0xc0 || marker===0xc2) {
      if (len<8 || bytes.readUInt16BE(pos+5)!==360 || bytes.readUInt16BE(pos+7)!==640) return null;
      return new File([new Uint8Array(bytes)],'poster.jpg',{type:'image/jpeg'});
    }
    pos+=2+len;
  }
  return null;
}
