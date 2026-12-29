import { gameCatalog } from '@/components/jeux/gameCatalog';

export const destinations = new Map([
  ['riposte', 'https://riposte-nowis.nowismorin.chatgpt.site/'],
  ['village', 'https://village-ia.vercel.app/'],
  ['poker', 'https://poker-menteur-self.vercel.app/'],
  ['heritier', 'https://client-jeux-millionnaire.vercel.app/'],
]);

const rules = new Map<string, [string, number]>([
  ['terre', ['Défis des habitants · /100', 100]],
  ['mecafab', ['Plans terminés', 36]],
  ['snatcher', ['Défi 60 s · étoiles', 600]],
  ['smash-50', ['Joueurs battus · /50', 50]],
  ['combien-de-oui', ['Points par partie', 60]],
  ['parchesi', ['Victoire · moins de tours', 10000]],
  ['riposte', ['Points par morceau', 5000000]],
  ['poker', ['XP par partie locale', 100000]],
  ['village', ['Expérience · XP', 10000000]],
  ['heritier', ['Fortune nette · $', 2000000000]],
  ['chess', ['Mat contre l’IA · moins de coups', 1000]],
  ['sudoku', ['Meilleur temps', 86400]],
  ['rock-paper-scissors', ['Manches gagnées de suite', 5]],
  ['archery', ['Points', 50000]],
  ['flappy-bird', ['Points', 50000]],
  ['solitaire', ['Points · partie gagnée', 2000]],
]);
const games = new Set([...gameCatalog.map((g) => g.slug), ...rules.keys()]);
export function metric(game: string) {
  return rules.get(game)?.[0] ?? 'Points';
}
export function validResult(game: string, value: number) {
  return (
    games.has(game) && Number.isSafeInteger(value) && value > 0 && value <= (rules.get(game)?.[1] ?? 10000000)
  );
}
// Les trois épreuves de vitesse ou d'efficacité se classent en ordre croissant.
export function rankingValue(game: string, value: number) {
  return ['sudoku', 'chess', 'parchesi'].includes(game) ? -value : value;
}
export function showScore(game: string, value: number) {
  if (game === 'sudoku') return Math.floor(value / 60) + ' min ' + String(value % 60).padStart(2, '0') + ' s';
  return value.toLocaleString('fr-CA');
}
export type Boards = Record<string, { name: string; score: number }[]>;
export type Standings = { boards: Boards; connected: boolean; nickname: string | null };
