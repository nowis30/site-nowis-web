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
