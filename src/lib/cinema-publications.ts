// Index only complete pairs from the same publication attempt. Staging objects,
// unpaired posters and user-provided storage paths are never served.
export const autoId = /^auto-[a-f0-9]{64}$/;
export const DEPTH_MAX_BYTES = 64 * 1024 ** 2;
export const historicTitles = [
  'Les feux de l’horloge',
  'Louise du Soleil Levant (Country Pop)',
  'les Morin'
] as const;
const historicId = /^nowis-film-[0-2]$/;
// A sidecar is never an independent title. Limit the suffix strictly to the
// existing canonical, historic or automatic ID forms, not arbitrary keys.
export const depthOriginalId = (id: string) =>
  /^depth-([\w-]{11}|nowis-film-[0-2]|auto-[a-f0-9]{64})$/.exec(id)?.[1] ?? null;
export const isDepthSource = (id: string, legacy: Set<string>) =>
  historicId.test(id) || autoId.test(id) || (/^[\w-]{11}$/.test(id) && legacy.has(id) && !/^nowis(?:360|3DS)/.test(id));
export function hasDepthOriginal(id: string, rows: Map<string, PublishedClip>, legacy: Set<string>) {
  return isDepthSource(id, legacy) && (historicId.test(id) || rows.has(id));
}
export function publishedDepths(rows: Map<string, PublishedClip>) {
  return Object.fromEntries([...rows.keys()].flatMap(id => {
    const original = depthOriginalId(id);
    return original ? [[original,id]] : [];
  }));
}
export const safeTitle = (s: string) => s.length > 0 && s.length <= 140 && !/[\u0000-\u001f\u007f/\\]/.test(s);
export type PublishedClip = { key: string; poster?: string; title?: string; added?: number };

export function publicationFolder(id: string, title: string, attempt: string) {
  if (!autoId.test(id) || !safeTitle(title) || !/^[0-9a-f-]{36}$/.test(attempt)) throw Error('Invalid clip');
  return 'nowis-cinema/public-v1/' + id + '/' + attempt + '/' + Buffer.from(title).toString('base64url');
}

export function cinemaIndex(keys: string[], legacy: Set<string>) {
  const rows = new Map<string, PublishedClip>();
  const pairs = new Map<string, { id: string; clip: PublishedClip }>();
  const depths = new Map<string, PublishedClip>();
  for (const key of keys) {
    const old = /^nowis-cinema\/public-v1\/([\w-]{11,75})\/\d{4}\/\d{2}\/\d{13}-[0-9a-f-]{36}-film\.mp4$/.exec(key);
    if (old) {
      const original = depthOriginalId(old[1]);
      if (original && isDepthSource(original, legacy) && !depths.has(old[1])) depths.set(old[1], { key });
      else if (!original && /^[\w-]{11}$/.test(old[1]) && legacy.has(old[1]) && !rows.has(old[1])) rows.set(old[1], { key });
    }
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
  // Do this after resolving automatic clip pairs: a map without a published
  // original is never served, even if its storage object still exists.
  for (const [id, clip] of depths) {
    const original = depthOriginalId(id);
    if (original && hasDepthOriginal(original, rows, legacy)) rows.set(id, clip);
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
