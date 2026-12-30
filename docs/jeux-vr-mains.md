# Salon VR : les mains, les jouets et la musique

Page : `/vr`. Tout le code est dans `public/vr/`, sans étape de compilation.

| Je veux changer… | Fichier |
| --- | --- |
| Les couleurs d'un décor, ou le décor d'un jeu | `decor.js` : `MONDES` et `PLACES` |
| L'air, le tempo ou l'instrument d'un jeu | `musique.js` : une ligne par jeu dans `AIRS` |
| Un bruit (taupe, vache, bois…) | `sons.js` : `B` |
| Les règles et les textes d'un jeu de table (tour, Glouton, dés, hamster…) | `atelier.js` |
| Les règles et les textes d'un jeu d'adresse (salade, taupes, arc, Pistache…) | `adresse.js` |
| Bonbons, briques, tuiles, sudoku, mouffettes, cartes | `casse.js` |
| Lettres, chiffres, quiz, machine à oui | `mots.js`, et les listes de mots et de questions dans `mots-liste.js` |
| Planète, serpent, poule, nuages, oiseau, Menteur, village | `voyage.js` |
| Prendre et ranger sans physique (cartes, lettres) | `prises.js` |
| L'allure des gants, la sensibilité de la prise | `mains.js` |
| Le poids, le rebond, le lancer, l'aide à la visée | `jouets.js` |
| La musique de Smash 50 et de MécaFab | `ambiance.js` (elle suit le bouton de son du jeu) |

## Ajouter un jouet

`j.jouet(groupe,{demi:[x,y,z],masse,nom})` rend un groupe 3D prenable. `nom` est la matière : elle donne le son, le rebond et le frottement.
`outil:true` garde l'objet dans la main sans serrer. `prise`, `lache`, `choc` et `chute` servent aux réactions drôles.

## À savoir

- Une manette vibre; une main nue ne vibre pas. `sentir()` ajoute donc toujours un son et un gonflement du gant.
- Les objets immobiles d'un jouet sont fusionnés (`k.fondre`). Une partie animée doit porter `userData.libre=true`.
- `physique.js` est cannon-es 0.20 (licence MIT, `LICENSE-cannon-es.txt`), réduit avec esbuild.
- Tests : `npm run test:vr`.

## Les lutins tannants : un jeu sur une vraie chanson

- La chanson de Nowis est dans `public/vr/chansons/lutins.mp3`; `CHANSONS`, dans `musique.js`, dit quel jeu joue quelle chanson. Si elle ne charge pas, le petit air du jeu (`AIRS`) prend le relais.
- `lutins-rythme.js` contient les battements mesurés, les passages doux et la finale. Si la chanson change, ces temps sont à remesurer.
- `caler(f)` dit à la musique où le jeu est rendu : une chanson coupée puis remise reprend au bon endroit.
- `.gitignore` écarte les `.mp3`, sauf ceux de `public/vr/chansons/`.

## Vertige : un monde réaliste à part

- `vertige.js` (le jeu), `vertige-ville.js` (la ville), `vertige-corps.js` (le laveur, la nacelle). Le jeu a sa propre scène et sa propre lumière; tout est remis en place dans `k.dispose`.
- 1 unité = 1 mètre, le vrai plancher du joueur est le plancher du jeu. On ne tourne jamais la tête du joueur à sa place.
- Les pièces derrière les vitres, les reflets et la rue mouillée sont calculés dans la carte graphique. Le reflet du joueur est un double retourné derrière la vitre. La ville l'est aussi (`envers`, `uInverse`, `filtrer`) : la grande façade est un vrai miroir plan, qui suit la tête au millimètre. Les autres tours n'ont qu'un reflet flou, tiré de la photo de `refleter()`.
- `refleter()` photographie la ville pour les miroirs : toujours entre deux images, jamais pendant.
- Si le casque passe sous 60 images par seconde, les pièces derrière les vitres se simplifient toutes seules.
- Il n'est offert que dans le Salon VR : aucune carte sur la page Jeux.
- Le jeu se joue seul : il est dans `FERMES` (`studio.js`), on ne peut pas encore s'y rejoindre.
