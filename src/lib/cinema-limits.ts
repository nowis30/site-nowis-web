// Independent of the CRM's document limits. Keep final copies within one storage operation.
export const CINEMA_MAX_BYTES = 4 * 1024 ** 3;
export const CINEMA_PART_BYTES = 32 * 1024 ** 2;
export const CINEMA_UPLOAD_SECONDS = 6 * 3600;

export function cinemaPartSizes(size: number) {
  if (!Number.isSafeInteger(size) || size < 4096 || size > CINEMA_MAX_BYTES) throw Error('Taille de film invalide.');
  return Array.from({ length: Math.ceil(size / CINEMA_PART_BYTES) },
    (_, i) => Math.min(CINEMA_PART_BYTES, size - i * CINEMA_PART_BYTES));
}
