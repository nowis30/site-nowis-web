export type ArtworkPurpose = 'avatar' | 'banner';

export const ARTWORK_DIMENSIONS = {
  avatar: { width: 720, height: 720 },
  banner: { width: 1800, height: 600 },
} as const;

export const ARTWORK_MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const ARTWORK_MAX_SOURCE_BYTES = 30 * 1024 * 1024;

const clamp = (number: number, min: number, max: number) => Math.min(max, Math.max(min, number));

/** Cover-fit once, then apply zoom and position in source-image coordinates. */
export function artworkCrop(sourceWidth: number, sourceHeight: number, purpose: ArtworkPurpose, zoom = 1, horizontal = 50, vertical = 50) {
  const target = ARTWORK_DIMENSIONS[purpose];
  const ratio = target.width / target.height;
  const coverWidth = Math.min(sourceWidth, sourceHeight * ratio);
  const coverHeight = coverWidth / ratio;
  const safeZoom = clamp(zoom, 1, 3);
  const width = coverWidth / safeZoom;
  const height = coverHeight / safeZoom;
  return {
    width, height,
    x: Math.max(0, sourceWidth - width) * clamp(horizontal, 0, 100) / 100,
    y: Math.max(0, sourceHeight - height) * clamp(vertical, 0, 100) / 100,
  };
}

export function artworkDragPosition(position: number, delta: number, viewportSize: number, cropSize: number, sourceSize: number) {
  const available = sourceSize - cropSize;
  if (available <= 0 || viewportSize <= 0) return position;
  return clamp(position - delta / viewportSize * cropSize / available * 100, 0, 100);
}

/** Only cropped JPEGs created by the new artwork uploader can be served. */
export function artistArtworkKey(parts: string[]) {
  const [userId, purpose, year, month, name] = parts;
  if (parts.length !== 5 || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId || '')
    || (purpose !== 'avatar' && purpose !== 'banner') || !/^20\d{2}$/.test(year || '') || !/^(0[1-9]|1[0-2])$/.test(month || '')
    || !new RegExp(`^\\d{13}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-${purpose}\\.jpg$`, 'i').test(name || '')) return null;
  const path = `/api/ai-music/artwork/${parts.join('/')}`;
  return { userId, purpose, key: `ai-community/${parts.join('/')}`, path };
}
