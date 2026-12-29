# Jouer ensemble dans le Salon VR

Deux à quatre casques se rejoignent depuis `/vr` et vont ensemble dans un jeu.

## Pour les joueurs
1. Galerie → **Jouer ensemble** → **Ouvrir un salon**. Le code est fait de quatre animaux.
2. L'ami choisit **J'ai un code**, ou touche **Rejoindre** si le salon paraît déjà (même maison, ou ami déjà accepté).
3. L'hôte dit **Oui, entre !** Ensuite, un seul choisit le jeu et tout le monde suit.

- 👥 : l'un contre l'autre (échecs, parchési, jetons, morpion, pierre-papier-ciseaux, ping-pong, paires, Menteur, quiz, machine à oui, dés, Smash 50, MécaFab).
- Les autres jeux partent du même tirage, côte à côte. Le pointage de chacun flotte au-dessus de sa tête.
- La voix s'active avec **Activer le micro** sur la page, avant d'entrer en VR.

## Où est quoi
| Quoi | Fichier |
| --- | --- |
| Se trouver : ouvrir, cogner, accepter | `src/lib/salon-vr/service.ts`, `src/app/api/vr/salon/route.ts` |
| Le fil entre les casques (WebRTC, relais, voix) | `public/vr/lien.js` |
| Les écrans « Jouer ensemble » | `public/vr/salle.js` |
| Têtes d'animaux et gants des amis | `public/vr/compagnons.js` |
| Places, tours, état partagé, liste des duels | `public/vr/duo.js` |
| Smash 50 contre un ami | `public/jeux/smash-50/ami.js` |
| MécaFab : arriver ensemble | `suivreSalon` dans `public/jeux/mecafab/friends.js` |

## Ajouter un duel
1. Inscrire le jeu et son nombre de places dans `DUELS` (`duo.js`).
2. Dans le jeu, lire `k.duo` : `moi` (ma place), `asseoir` (où mettre les amis), `etat(lire, poser)` puis `publier()` après chaque coup.
3. Quand plusieurs jouent en même temps, passer par `demander` : l'arbitre (première place occupée) tranche.
4. `npm run test:vr` ouvre chaque duel à deux et à trois et simule un ami qui revient.

## Réseau et vie privée
- Le site présente les casques, puis ils se parlent directement. Si leur réseau l'empêche, les messages passent par le site, plus lentement : bon pour les jeux à tour de rôle, trop lent pour le ping-pong.
- Les salons utilisent la table `yes_no_rooms` sous une clé `VR-0000`. Aucune migration. Un salon vide s'efface, et tout expire après 20 minutes sans activité.
- Aucun nom, aucun texte libre. L'adresse de la maison n'est gardée qu'en empreinte, le temps du salon. La voix n'est pas enregistrée.

## Regarder sans toucher
- **Jouer ensemble** → **👀 Regarder** montre les salons ouverts aux regards. On choisit une partie et on se promène autour avec le bâton de la manette, ou avec **Autre place**.
- Les joueurs ne voient de l'observateur que ses yeux. Il n'a ni mains, ni voix, et n'entend pas les joueurs.
- L'hôte ouvre ou ferme les regards avec **👀 Regards · oui / non**. Le choix reste dans son casque. Huit observateurs au plus par salon.
- `public/vr/miroir.js` : le casque de l'hôte photographie sa table huit fois par seconde et n'envoie que ce qui bouge. L'observateur reçoit des formes, jamais les règles : tout nouveau jeu se regarde donc sans rien ajouter.
- Tout passe par le site, avec environ deux secondes de retard. L'observateur ne reçoit ni le code du salon, ni l'adresse des casques. Rien ne part quand personne ne regarde.
- Smash 50 et MécaFab ont leur propre page : on ne peut pas encore les regarder.
