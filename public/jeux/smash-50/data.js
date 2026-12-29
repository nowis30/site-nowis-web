// Toutes les données du jeu : joueurs, tournois, magasin et objets arcade.
// Pour changer un nom, un prix ou une blague, c'est ici.

// Du plus facile (niveau 1) au champion (niveau 50).
// nom | style | chapeau | couleur du chandail | phrase
const LISTE = `
Ti-Paul Latulipe|mur|casquette|#e0a43a|Je joue juste en attendant que la sécheuse finisse.
Mononc' Réjean|lob|casquette|#7a8f3c|Dans mon temps, on jouait avec une planche.
Gisèle Bouclair|mur|permanente|#d86a9a|J'ai apporté des carrés aux dattes.
Kevin Pantoufle|equi|tuque|#4a7fd0|Je me suis levé il y a cinq minutes.
Matante Huguette|coupe|permanente|#a35bc0|Je te bats, pis après on mange.
Jean-Guy Boulette|mur|chantier|#e8762c|Je suis encore sur mon heure de lunch.
Sandrine Bricole|equi|couette|#3fa796|J'ai réparé ma palette avec du ruban gris.
Le p'tit Mathis|attaque|casquette|#e04848|Mon père m'a dit de te laisser une chance. Non.
Roger Canapé|lob|chauve|#8b6b4a|Je bouge pas. C'est ma stratégie.
Linda Tornade|attaque|bandeau|#ef5b7a|Attache ta tuque.
Fernand Lacroûte|coupe|chef|#f2f0e6|Ma balle est comme ma pâte : elle lève.
Josée Turbo|attaque|couette|#f0b429|J'ai bu quatre cafés.
Steeve Mulet|equi|mulet|#2f5fb3|En avant c'est sérieux, en arrière c'est le party.
Bernadette Fusée|effet|permanente|#5c7cfa|J'ai 74 ans pis j'ai pas mal nulle part.
Gaston Lapalette|mur|casquette|#5a8f53|Tout ce que t'envoies, je te le renvoie.
Chloé Zigzag|effet|toque|#c65ad6|Gauche? Droite? Devine.
Normand Cossin|coupe|chantier|#d9a514|J'ai un truc pour ça dans mon garage.
Mélodie Tictac|equi|couette|#33a1c9|Je garde le rythme. Toi?
Big Dan Tremblote|attaque|chauve|#b23a3a|C'est pas moi qui tremble, c'est la table.
Solange Ricochet|mur|toque|#6fae45|Ça va revenir. Ça revient toujours.
Yvon Débarque|lob|tuque|#3d6fa8|Regarde en haut. Plus haut.
Pénélope Smash|attaque|bandeau|#ff6b35|Je m'appelle de même pour une raison.
Marcel Courant-d'Air|coupe|chauve|#7d8ca3|Tu vas entendre la balle, mais pas la voir.
Fatima Éclair|attaque|couette|#ffb703|Cligne pas des yeux.
Dr Omar Spin|effet|toque|#2a9d8f|La théorie dit que tu la rates.
Ginette Béton|mur|permanente|#8d99ae|Un mur, ça se fatigue pas.
Théo Gravité|lob|afro|#6a4cba|Elle va redescendre. Peut-être.
Carole Coupe-Coupe|coupe|toque|#d1495b|Coiffeuse le jour, coupeuse le soir.
Stéphane Bolide|attaque|mulet|#e63946|Je roule en 4 cylindres, mais je joue en V8.
Li-Ann Métronome|equi|couette|#118ab2|Un, deux. Un, deux. Perdu.
Hector Virage|effet|bandeau|#f3722c|Ma balle prend les courbes à 100.
Rose Dynamite|attaque|afro|#ef476f|La mèche est allumée.
Raoul Caoutchouc|mur|chauve|#4d908e|Je plie, mais je casse pas.
Nadia Foudre|attaque|toque|#577590|Le tonnerre vient après le point.
Pépère Tornade|effet|casquette|#90755e|J'ai inventé cet effet-là en 1961.
Zoé Laser|attaque|bandeau|#06d6a0|Droit au coin. À chaque fois.
Victor Glaçon|coupe|tuque|#8ecae6|Je sue pas. Jamais.
Mireille Mirage|effet|permanente|#bc6c25|La balle était là. Elle l'est plus.
Bob l'Écho|mur|afro|#606c38|Je te renvoie ta balle, en mieux.
Anouk Tempête|attaque|couette|#219ebc|Avis de vents violents.
Professeur Pivot|effet|hautforme|#5e548e|Leçon numéro un : tu perds.
Sergio Tonnerre|attaque|mulet|#9d0208|Mets des bouchons.
Inès Boomerang|coupe|toque|#e9c46a|Lance-la, elle te revient dans le front.
Maximilien Marbre|mur|chauve|#adb5bd|Rien ne passe. Rien.
Kim Cyclone|effet|bandeau|#7209b7|L'œil du cyclone, c'est moi.
La Comtesse Slice|coupe|hautforme|#800f2f|Je vous en prie, ratez.
Igor Titane|attaque|chantier|#495057|Table neuve? Pas pour longtemps.
Maître Wong-Gagnon|equi|toque|#1d3557|La balle n'existe pas. Le point, oui.
Aurora Zéro-Faute|equi|couette|#f8f9fa|Ma dernière erreur date de l'an passé.
Le Grand Rebond|roi|couronne|#d4a017|Quarante-neuf l'ont essayé. À ton tour.`.trim().split('\n');

export const STYLES = {
  equi: 'Équilibré', mur: 'Défenseur', attaque: 'Attaquant', coupe: 'Coupeur', lob: 'Lobeur', effet: 'Roi de l’effet', roi: 'Sait tout faire',
};
const PEAUX = ['#f3c9a5', '#e8b08a', '#c98a5e', '#8d5a3a', '#5f3b26', '#f7d7bd'];
const CHEVEUX = ['#2b1d14', '#5a3a22', '#a8642e', '#d9b063', '#8c8c90', '#191919', '#b5432a'];
export const JOUEURS = LISTE.map((ligne, i) => {
  const [nom, style, tete, maillot, phrase] = ligne.split('|');
  const agee = /Matante|Mononc|Pépère|Gisèle|Bernadette|Fernand/.test(nom);
  return {
    niveau: i + 1, nom, style, phrase,
    look: {
      tete, maillot, peau: /Omar|Fatima/.test(nom) ? PEAUX[2] : PEAUX[(i * 7 + (i >> 2)) % 6],
      cheveux: agee ? '#cfcfd2' : CHEVEUX[(i * 5 + 3) % 7],
      barbe: /Paul|Réjean|Guy|Roger|Fernand|Normand|Dan |Yvon|Bob|Hector|Raoul|Pépère|Igor|Wong|Rebond/.test(nom),
      lunettes: i % 5 === 1 || /Dr |Professeur/.test(nom),
      gros: 1 + ((i * 13) % 7) / 18,
    },
  };
});

// Chaque tournoi est une pyramide. `de` et `a` : niveaux invités.
const T = (nom, salle, de, a, taille, bourse) => ({ nom, salle, de, a, taille, bourse });
export const CIRCUITS = [
  { nom: 'Circuit du sous-sol', tournois: [
    T('Coupe de la fournaise', 'soussol', 1, 7, 8, 150),
    T('Classique du divan brun', 'soussol', 3, 10, 8, 230),
    T('Finale du sous-sol', 'soussol', 5, 13, 8, 350)] },
  { nom: 'Circuit du gymnase', tournois: [
    T('Tournoi des espadrilles', 'gymnase', 9, 17, 8, 550),
    T('Coupe du concierge', 'gymnase', 12, 20, 8, 800),
    T('Finale du gymnase', 'gymnase', 14, 23, 8, 1200)] },
  { nom: 'Circuit de l’aréna', tournois: [
    T('Coupe de la Zamboune', 'arena', 19, 27, 8, 1800),
    T('Classique du casse-croûte', 'arena', 22, 30, 8, 2600),
    T('Finale de l’aréna', 'arena', 24, 33, 8, 3800)] },
  { nom: 'Circuit national', tournois: [
    T('Open des grandes ligues', 'stade', 29, 37, 8, 5500),
    T('Coupe d’un océan à l’autre', 'stade', 31, 41, 8, 8000),
    T('Finale nationale', 'stade', 28, 43, 16, 12000)] },
  { nom: 'Circuit mondial', tournois: [
    T('Grand Prix de la planète', 'mondial', 39, 47, 8, 17000),
    T('Masters du rebond', 'mondial', 41, 49, 8, 24000),
    T('Championnat du monde', 'mondial', 36, 50, 16, 40000)] },
];
export const TOURNOIS = CIRCUITS.flatMap((c, ci) => c.tournois.map((t) => ({ ...t, circuit: ci })));
TOURNOIS.forEach((t, i) => { t.id = i; });

// vit : puissance · ctl : contrôle · eff : effet · taille : rayon de frappe
const P = (nom, prix, vit, ctl, eff, taille, rouge, bois, mot) => ({ nom, prix, vit, ctl, eff, taille, rouge, bois, mot });
export const PALETTES = [
  P('La vieille du chalet', 0, .10, .30, .10, 1, '#a5483c', '#b98a55', 'Il manque un morceau de caoutchouc, mais elle a du vécu.'),
  P('Loisir 3 étoiles', 180, .22, .38, .20, 1.03, '#d7263d', '#c99a62', 'Trois étoiles, données par le fabricant.'),
  P('Club Classique', 600, .34, .48, .30, 1.06, '#d7263d', '#a86f3c', 'La palette des mardis soirs sérieux.'),
  P('Érable massif', 1500, .42, .60, .38, 1.09, '#c81d25', '#d9a066', 'Goûte légèrement le sirop.'),
  P('Collante Pro', 3500, .50, .64, .62, 1.12, '#f0386b', '#7b4a2a', 'La balle a de la misère à partir.'),
  P('Carbone 5 plis', 8000, .68, .70, .62, 1.15, '#ff2e4c', '#2b2d33', 'Plus légère que ton portefeuille après l’achat.'),
  P('Tonnerre bleu', 16000, .82, .76, .72, 1.18, '#1f6fff', '#1c1c22', 'Fait un bruit d’orage. Garanti deux ans.'),
  P('Titane mondial', 32000, .92, .86, .86, 1.22, '#ff7a00', '#8f99a8', 'Celle que les champions cachent dans un coffre.'),
  P('La Rebondissante d’or', 60000, 1, .96, 1, 1.28, '#ffd23f', '#e0a100', 'Forgée dans une balle éternelle.'),
];
// tempo : ralentit la balle qui s'en vient vers toi
const S = (nom, prix, tempo, col, mot) => ({ nom, prix, tempo, col, mot });
export const SOULIERS = [
  S('Bas de laine', 0, 0, '#c9c2b2', 'Ça glisse, mais c’est chaud.'),
  S('Gougounes', 120, .03, '#35c2c9', 'Flip. Flop. Point.'),
  S('Espadrilles du gym', 500, .06, '#f4f4f4', 'Elles couinent, donc elles marchent.'),
  S('Runnings à ressorts', 1800, .09, '#ff8a3d', 'Trois pouces plus près du plafond.'),
  S('Semelles Turbo', 5000, .12, '#e63946', 'Zéro à la balle en 0,4 seconde.'),
  S('Éclairs jaunes', 14000, .16, '#ffd60a', 'Le monde a l’air au ralenti.'),
  S('Souliers du champion', 36000, .20, '#b388ff', 'Tu arrives avant la balle.'),
];
// bonus : argent gagné en plus
const B = (nom, prix, bonus, dessus, ligne, pied, mot) => ({ nom, prix, bonus, dessus, ligne, pied, mot });
export const TABLES = [
  B('Verte du sous-sol', 0, 0, '#1c6b4f', '#f3f0e4', '#5b4636', 'Un verre a laissé un rond. On joue avec.'),
  B('Bleue du club', 400, .10, '#1f5fae', '#ffffff', '#30343b', 'Les commanditaires commencent à te remarquer.'),
  B('Rouge brique', 1600, .20, '#9e2b25', '#ffe9d6', '#2d2a2a', 'Elle paraît bien à la télé.'),
  B('Noyer verni', 4500, .30, '#6a4023', '#ffe6b8', '#2f1b0e', 'Sous-verre obligatoire.'),
  B('Noire de finale', 12000, .45, '#17181d', '#ffcf33', '#b8860b', 'Même les arbitres murmurent.'),
  B('Glace d’aréna', 28000, .60, '#bfe6f5', '#d7263d', '#3a6ea5', 'Resurfacée entre chaque point.'),
  B('Table galactique', 55000, .80, '#2b1458', '#7df9ff', '#c0c4d6', 'Rapporte même en orbite.'),
];
export const RAYONS = [
  { cle: 'pal', nom: 'Palettes', liste: PALETTES },
  { cle: 'sou', nom: 'Souliers', liste: SOULIERS },
  { cle: 'tab', nom: 'Tables', liste: TABLES },
];

// r : rayon en mètres · e : rebond · air : combien l'air la freine et la fait courber (1 = balle de ping-pong) · fou : rebond imprévisible · saut : petit bond de plus
const O = (id, nom, r, e, air, fou, mot, plus = {}) => ({ id, nom, r, e, air, fou, mot, ...plus });
export const BALLES = [
  O('volley', 'Ballon de volleyball', .085, .86, .7, 0, 'Trois touches permises. Non, une.'),
  O('plage', 'Ballon de plage', .12, .84, 1.3, .15, 'Sent la crème solaire.'),
  O('super', 'Superballe', .032, .97, .3, .1, 'Elle prend de la vitesse à chaque coup. Bonne chance.', { accel: 1 }),
  O('canard', 'Canard de bain', .06, .84, .6, .6, 'Coin. Coin coin.'),
  O('poulet', 'Poulet en caoutchouc', .06, .82, .6, .8, 'Aucun vrai poulet n’a été servi.'),
  O('football', 'Ballon de football', .065, .84, .4, 1.1, 'Personne sait où il va. Lui non plus.'),
  O('grenouille', 'Grenouille en caoutchouc', .055, .84, .5, .3, 'Elle saute quand ça lui tente.', { saut: 1 }),
  O('gelatine', 'Cube de gélatine', .06, .86, .4, .4, 'Aux fraises. Touche pas avec tes doigts.'),
  O('pneu', 'Pneu de tondeuse', .07, .85, .3, .35, 'Pose incluse, balancement en sus.'),
  O('basket', 'Ballon de basket', .09, .88, .3, 0, 'Deux points si ça rentre dans le col du chandail.'),
  O('bombe', 'Bombe à confettis', .06, .86, .3, .1, 'Quand ça pète de ton côté, tu perds le point.', { meche: 1 }),
];
export const BALLE = { id: 'ping', nom: 'Balle de ping-pong', r: .02, e: .9, air: 1, fou: 0 }; // 40 mm, 2,7 g
// rayon : taille de frappe · vit/ctl/eff comme les palettes · son : voir audio.js
const Q = (id, nom, rayon, vit, ctl, eff, son, mot) => ({ id, nom, taille: rayon, vit, ctl, eff, son, mot });
export const ENGINS = [
  Q('poele', 'Poêle à frire', 1.15, .7, .6, .2, 'cloche', 'Antiadhésive. La balle aussi.'),
  Q('tapette', 'Tapette à mouches', 1.05, .4, .8, .7, 'fouet', 'Les mouches sont dans les estrades.'),
  Q('poisson', 'Morue congelée', 1.1, .6, .45, .9, 'floc', 'À remettre au congélateur entre les points.'),
  Q('guitare', 'Guitare', 1.3, .65, .55, .5, 'guitare', 'Chaque retour est un solo.'),
  Q('gougoune', 'Gougoune', .95, .5, .75, .6, 'floc', 'L’arme préférée des mamans.'),
  Q('debouchoir', 'Débouchoir', 1, .45, .85, .3, 'pop', 'Il en a vu d’autres.'),
  Q('madrier', 'Bout de deux-par-quatre', 1.1, .9, .4, .1, 'bois', 'Mesuré deux fois, coupé une fois.'),
  Q('main', 'Main géante', 1.4, .5, .6, .3, 'floc', 'Tope là!'),
  Q('tennis', 'Raquette de tennis', 1.35, .85, .4, .5, 'fouet', 'T’es dans le mauvais sport.'),
  Q('pelle', 'Pelle à neige', 1.5, .6, .35, .2, 'cloche', 'Rentabilisée en deux tempêtes.'),
];
export const FOLIES = [
  { id: 'lune', nom: 'Gravité lunaire', mot: 'Tout flotte. Même les arbitres.' },
  { id: 'vent', nom: 'Grand vent', mot: 'Quelqu’un a laissé la porte ouverte.' },
  { id: 'filet', nom: 'Filet yo-yo', mot: 'Il monte. Il descend. Il niaise.' },
  { id: 'tete', nom: 'Grosse tête', mot: 'Ton adversaire se prend pour un autre.' },
  { id: 'glace', nom: 'Table glacée', mot: 'La balle accélère au rebond.' },
  { id: 'mini', nom: 'Engins géants', mot: 'Le magasin s’est trompé de grandeur.' },
];
export const BLAGUES = {
  moi: ['En plein dans les dents du sofa!', 'Ça, ça va sur le frigo.', 'Appelle ta mère, c’était beau.', 'L’arbitre a échappé son sandwich.', 'Quelqu’un filme, j’espère?', 'Point propre comme un sou neuf.'],
  lui: ['Le vent. C’était sûrement le vent.', 'La balle avait un rendez-vous.', 'On va dire que c’était un échauffement.', 'Ton engin demande un transfert.', 'Même le canard a détourné les yeux.', 'C’est correct, le tapis est propre.'],
  long: ['Il y en a qui ont fini leur popcorn.', 'Cet échange a droit de vote.', 'On est rendus au printemps.'],
};
