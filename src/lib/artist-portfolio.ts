export const ARTIST_BIO_MAX = 64_000;
export const SONG_DESCRIPTION_MAX = 6_000;
// Keep larger JSON limits scoped to the two editorial endpoints. JSON escaping
// can expand text up to six bytes per UTF-16 code unit.
export const ARTIST_PROFILE_JSON_MAX = 512 * 1024;
export const SONG_DESCRIPTION_JSON_MAX = 96 * 1024; // Description plus up to 20 listening links.
export const ARTIST_CATALOG_PAGE_SIZE = 24;

export const PORTFOLIO_PROMPTS = [
  { title: 'Mon parcours', prompt: 'Quand et pourquoi avez-vous commencé à créer ?' },
  { title: 'Mon univers artistique', prompt: 'Quels thèmes, émotions, styles et influences vous définissent ?' },
  { title: 'Mes concepts et mon processus créatif', prompt: 'Comment naissent vos idées ? Quels outils IA utilisez-vous et quel rôle jouez-vous dans la création ?' },
  { title: 'Mes projets accomplis', prompt: 'Quels albums, chansons, clips, collaborations ou autres réalisations vous rendent fier ?' },
  { title: 'Mes projets à venir', prompt: 'Que préparez-vous et quelles collaborations recherchez-vous ?' },
] as const;

export function appendPortfolioHeading(bio: string, title: string) {
  const heading = `## ${title}`;
  if (bio.split(/\r?\n/).some((line) => line.trim() === heading)) return bio;
  const next = `${bio.trimEnd()}${bio.trim() ? '\n\n' : ''}${heading}\n\n`;
  return next.length <= ARTIST_BIO_MAX ? next : bio;
}

// Only explicit ## headings are interpreted, never HTML or arbitrary Markdown.
// Existing plain-text biographies remain readable without migration.
export function portfolioSections(bio: string) {
  const sections: { heading: string | null; text: string }[] = [];
  let heading: string | null = null;
  let lines: string[] = [];
  const flush = () => {
    const text = lines.join('\n').trim();
    if (text) sections.push({ heading, text });
    lines = [];
  };
  for (const line of bio.split(/\r?\n/)) {
    const match = /^##\s+(.{1,120})$/.exec(line.trim());
    if (match) { flush(); heading = match[1]; }
    else lines.push(line);
  }
  flush();
  return sections;
}

export function portfolioExcerpt(bio: string | null, max = 320): string | null {
  if (!bio) return null;
  const plain = portfolioSections(bio).map((section) => section.text).join(' ').replace(/\s+/g, ' ').trim();
  if (!plain) return null;
  return plain.length <= max ? plain : `${plain.slice(0, max - 1).trimEnd()}…`;
}

export function artistCatalogPage(value: string | string[] | undefined) {
  const page = typeof value === 'string' ? Number(value) : 1;
  return Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10_000) : 1;
}
