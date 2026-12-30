# Se rejoindre dans le Salon VR

En entrant dans `/vr`, chacun arrive **dans son salon privé**. Ses amis l'y rejoignent, ou on passe par le **hall public**, au choix, à chaque visite. Les deux marchent pareil : on se voit, on se parle, et chacun choisit son jeu.

## Pour les joueurs
0. **Chez soi** : personne n'entre sans un oui. *Inviter mes amis* montre quatre animaux à dire à voix haute. Ceux de la même maison et les amis déjà acceptés voient un bouton *Rejoindre*.
1. **Le hall public** : une page prévient qu'on y croise des inconnus. Jusqu'à 8 personnes debout en cercle; quand il est plein, un autre s'ouvre. *Mon salon* ramène en privé.
2. **Toucher quelqu'un** : *Jouer avec lui* (on choisit un jeu, l'invitation part toute seule), *Aller voir* s'il joue déjà, *Couper sa voix* ou *Bloquer*.
3. **Aller voir** : on se promène autour de sa table. Il voit nos yeux et nous entend. **🙋 Demander à jouer** : il répond *Oui* ou *Pas maintenant*.
4. **Dans un jeu** : **👋 Inviter** montre ceux du hall.
5. **La voix** va seulement à ceux qui sont au même endroit : le hall ensemble, chaque table ensemble. Le micro est fermé en arrivant.

- 👥 : l'un contre l'autre. La partie recommence quand un joueur s'ajoute; une table pleine se regarde.
- Les autres jeux : côte à côte, même tirage, le pointage de chacun au-dessus de sa tête.
- MécaFab et La Terre prennent toute la place : on ne peut pas s'y joindre à partir du hall. Ils ont leur propre multijoueur.

## Où est quoi
| Quoi | Fichier |
| --- | --- |
| Halls communs, salons privés | `src/lib/salon-vr/service.ts`, `src/app/api/vr/salon/route.ts` |
| Le fil entre les casques (WebRTC, relais, voix) | `public/vr/lien.js` |
| Qui est où, invitations, demandes, blocages | `public/vr/hall.js` |
| Les écrans du hall | `public/vr/salle.js` |
| Tables : s'asseoir, partir, regarder | `public/vr/studio.js` |
| Têtes d'animaux et gants | `public/vr/compagnons.js` |
| Tours et état partagé d'un duel | `public/vr/duo.js` |
| Images envoyées à ceux qui regardent | `public/vr/miroir.js` |

## Ajouter un duel
1. Inscrire le jeu et son nombre de places dans `DUELS` (`duo.js`).
2. Dans le jeu, lire `k.duo` : `moi`, `asseoir`, `etat(lire, poser)` puis `publier()` après chaque coup.
3. Quand plusieurs jouent en même temps, passer par `demander` : l'arbitre (première place occupée) tranche.
4. `npm run test:vr` ouvre chaque duel à deux et à trois.

## Réseau et vie privée
- Rien n'arrive sans un oui : `suivre` refuse toute table qu'on n'a ni demandée ni acceptée (`hall.permis`).
- Aucun nom, aucun texte libre : des animaux seulement. Rien n'est enregistré.
- Le site présente les casques, puis ils se parlent directement; chacun peut donc techniquement connaître l'adresse Internet des autres, comme dans tout appel direct. Si le réseau bloque le direct, les messages passent par le site, plus lentement et **sans voix**. Un serveur TURN réglerait ça.
- Un casque silencieux depuis 15 secondes disparaît. Tables `yes_no_rooms`, clés `VR-0000` à `VR-0049` pour les halls, les autres pour les salons privés. Aucune migration.
