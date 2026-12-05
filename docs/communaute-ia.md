# Communauté musicale IA NOWIS

## État de cette livraison

Développement local préparé le 5 décembre 2026. **Publication autorisée par l’utilisateur et en cours de préparation; aucune réussite de déploiement ou de migration de production n’est encore déclarée ici.** Les comptes et contenus de démonstration utilisés pour les essais appartiennent uniquement à une base locale isolée.

La source initiale partait de `123588b`, tandis que la production relevée correspond à `083b350`. La copie de publication est maintenant construite à partir de ce `main` (`codex/communaute-ia-publication`), avec les changements communautaires et les corrections de dépendances nécessaires à la validation de sécurité. Les modifications préexistantes relatives aux ateliers et aux tarifs ne font pas partie de cette livraison.

## Parcours proposés

- `/communaute-ia` : rechercher les créations, filtrer par outil, trier par date ou note et écouter les médias compatibles dans la page. La recherche et le classement portent sur tout le catalogue; les résultats sont paginés par 60.
- `/communaute-ia/artistes` : découvrir les artistes approuvés, même sans chanson publiée.
- `/communaute-ia/compte` : rejoindre la communauté ou se connecter avec un lien reçu par courriel.
- `/communaute-ia/profil` : choisir son nom public, sa description, ses images et ses préférences de contact.
- `/communaute-ia/mes-creations` : gérer ses musiques de tous statuts et les retirer de NOWIS à tout moment après confirmation. Le retrait les masque immédiatement du catalogue et de la page artiste, sans attendre la modération; les médias externes restent chez leur fournisseur.
- `/communaute-ia/artiste/[slug]` : consulter un artiste, ses créations et ses notes, puis accéder aux messages privés.
- Les espaces de salon, de messages et de modération sont accessibles depuis la navigation communautaire.

Un profil approuvé est nécessaire pour envoyer des messages privés, écrire dans le salon ou commenter. Les comptes historiques ne publient jamais automatiquement leur nom civil à la place d’un nom d’artiste choisi. Les étoiles vont de 1 à 5; un membre peut modifier son vote, avec un seul vote par cible et sans noter ses propres créations ou son propre profil.

Le courriel de connexion reste privé. Le courriel de contact du profil est un champ distinct, facultatif. Son affichage public et l’autorisation d’être contacté par NOWIS nécessitent chacun un choix explicite. Un artiste peut désactiver les nouveaux messages privés.

## Modération

Tous les nouveaux textes publics, profils, créations et messages privés attendent une approbation humaine. Une liste de termes aide au tri; elle ne certifie jamais qu’un texte est acceptable et ne publie rien automatiquement. La modération peut examiner, approuver, refuser ou retirer un contenu déjà approuvé.

Les messages privés en attente ou refusés restent visibles à leur auteur. Ils sont remis au destinataire après approbation seulement; un retrait les masque de nouveau au destinataire. Les modérateurs peuvent lire ces messages pour les examiner. La messagerie ne doit donc pas être présentée comme chiffrée de bout en bout.

Modifier une présentation publique approuvée la remet en attente. Modifier uniquement les préférences privées ne retire pas cette présentation. Les contrôles de concurrence empêchent d’approuver une version qui a changé pendant la revue, ou d’annuler un rejet par une sauvegarde de préférences devenue obsolète.

La migration conserve les profils et morceaux déjà publiés comme approuvés, maintient les morceaux précédemment cachés comme refusés et place les anciens commentaires en attente de revue.

Le retrait par le propriétaire est indépendant de la modération. Un membre connecté peut retirer sa propre création, qu’elle soit approuvée, en attente ou refusée, même si son profil attend une validation. Le serveur vérifie le lien entre le morceau, le profil et le compte; une identité fournie par le navigateur ne suffit jamais. Le retrait conserve l’historique interne, mais masque immédiatement la création du catalogue, des recherches, des classements et de la page artiste. Une course entre approbation et retrait ne permet pas de republier le morceau; une contrainte PostgreSQL l’interdit également. Les liens historiques sans propriétaire ne sont attribués à aucun membre automatiquement.

## Architecture et accès

- Les pages utilisent les composants de `src/components/community/` et les routes de `src/app/api/ai-music/`.
- `src/lib/community-auth.ts` gère les liens de connexion à usage unique et les sessions communautaires. Les jetons sont conservés sous forme de condensats; expiration et changements d’identité du compte sont contrôlés.
- Le cookie communautaire est privé, `HttpOnly` et distinct des sessions CRM/client. Une connexion communautaire ne donne aucun accès au CRM ni au portail client.
- L’accès à la modération exige un compte actif `ADMIN`, vérifié par le serveur. La session communautaire dédiée permet ce parcours; la compatibilité avec une session CRM administrateur existante est également contrôlée côté serveur.
- `src/lib/ai-community-api.ts` et `src/lib/ai-community-policy.ts` centralisent les contrôles et règles sociales. Les mutations vérifient leur origine, valident les données et appliquent des limites de fréquence.
- Prisma et PostgreSQL conservent profils, publications, votes, messages, états de modération, sessions et liens de connexion. Les réponses privées sont servies sans mise en cache.

Deux migrations additives doivent être appliquées dans cet ordre : `prisma/migrations/20261205010000_ai_community_platform/migration.sql`, puis `prisma/migrations/20261205020000_ai_music_owner_withdrawal/migration.sql`. La première ajoute les structures communautaires, les contraintes des notes et la protection des tables concernées. La seconde ajoute `withdrawnAt` et la contrainte empêchant la republication d’une création retirée. RLS est activé; les privilèges de `PUBLIC`, `anon` et `authenticated` sont retirés. L’accès applicatif passe par les contrôles serveur Prisma, avec un rôle de base de données approprié. Ne pas ouvrir ces tables directement à l’API navigateur pour contourner un problème de configuration.

## Activation en préparation

1. Le patch communautaire a été reporté sur le `main` relevé (`083b350`) et cette copie a été compilée avec succès. Revérifier la version de production avant la publication; les modifications d’ateliers/tarifs restent exclues.
2. Vérifier la configuration de la base, la migration déjà appliquée sur cette base et le rôle serveur utilisé. Tester la migration exacte sur une copie isolée avant toute application de production; ne pas lancer toutes les migrations en attente depuis cet ancien checkout sans les examiner.
3. Configurer `RESEND_API_KEY` et l’expéditeur autorisé pour les liens de connexion. Vérifier les URL et origines du déploiement. Ne jamais placer la clé dans une variable publique ou dans le navigateur.
4. Prévoir un compte `ADMIN` existant et une personne qui traite la file de modération. Une inscription publique ne doit jamais accorder ce rôle.
5. Terminer les validations ci-dessous, puis appliquer les deux migrations et publier suivant le processus de mise en production retenu. Vérifier ensuite les parcours réels, y compris réception d’un lien de connexion, lecture des médias, modération et retrait d’une création de test.

Le script privé `migration-production.sql` dans le dossier de livraison applique uniquement ces deux migrations et leurs entrées d’historique Prisma dans une transaction. Il contrôle la base et le rôle attendus, les 41 migrations terminées du préflight, l’absence de migration incomplète et l’absence du nouveau schéma. Les données CRM, les anciens contenus et l’historique précédent sont comparés avant/après sous verrou court. Une erreur annule toutes les opérations. Les empreintes des fichiers publiés doivent correspondre au manifeste; utiliser `psql` avec `ON_ERROR_STOP=1`. Après une erreur de transport, lire l’état du serveur avant toute nouvelle tentative.

## Tests et validation

Tests ciblés disponibles :

```text
node --import tsx --test scripts/ai-community-social.test.ts
node --test scripts/community-withdrawal-ui.test.cjs
node --import tsx scripts/community-integration.test.ts
node --import tsx scripts/community-withdrawal.test.ts
```

Le test social exécute notamment une migration PostgreSQL via PGlite et vérifie confidentialité, permissions, votes et modération. Les tests d’intégration et de retrait refusent de démarrer ailleurs que sur la base de test locale explicitement prévue; ils exercent les routes réelles contre PostgreSQL, y compris la concurrence, l’isolement des messages, la recherche sur plus de 60 créations et le retrait réservé au propriétaire. Consulter leurs gardes de connexion avant de les lancer; ne jamais leur fournir une base réelle. Le test UI vérifie confirmation, annulation, erreurs, double clic et pagination après retrait.

Validation locale terminée le 5 décembre 2026 :

- Installation verrouillée avec `npm ci --ignore-scripts` et `.npmrc` (`install-links=true`), puis génération Prisma 6.19.3. Après correction des dépendances, installation avec npm 11.21.0 réussie. Next et sa configuration ESLint sont en 16.4.5, React en 19.3.0. La machine utilise Node 22.19.0; le projet cible Node 24 en hébergement, dont la validation reste à confirmer par la CI.
- Compilation complète de la copie de publication issue de `main`, avec `NOWIS_NEXT_DIST_DIR=.next-community-build` et `next build --webpack` : réussite, TypeScript inclus, 194 pages statiques générées. Webpack a servi à contourner une restriction locale Windows sur les liens requis par Turbopack. Le build par défaut Turbopack n’est pas validé sur cette machine.
- `npm run lint` sur l’ensemble de `src` : réussite, sans avertissement ni erreur, après passage à ESLint 10.16.0. Les huit tests ciblés de compatibilité ESLint et de sécurité de braces passent également.
- Tests sociaux, migration SQL, lecteurs, CSP, cache et navigation : 23 tests réussis. Tests d’intégration contre PostgreSQL 18.6 local : tous les parcours passent, dont votes uniques, concurrence, pagination globale et isolement des messages.
- Validation des deux migrations communautaires : 10 tests réussis sur une base isolée. Ces essais ne prouvent pas leur application en production.
- `npm run test:security-audit` : 220 tests réussis, zéro échec. Les assertions de l’ancienne inscription communautaire fermée ont été remplacées par celles du lien de connexion.
- Navigateur Chrome : écoute d’un fichier audio de test, un seul lecteur actif, affichage à 390 pixels, vote, félicitations, attente de modération, approbation puis réception, consommation du lien, création d’un profil en attente et déconnexion réussis. Aucun événement d’erreur JavaScript observé.
- Retrait d’une création dans le navigateur : six groupes de contrôles réussis, avec vérification finale de l’affichage mobile.
- Version compilée en mode production, servie localement : rendu des profils et du catalogue, hydratation de la messagerie sous CSP à nonce et retour à la ligne des titres longs vérifiés. Ces contrôles locaux ne constituent pas une validation du service hébergé.
- Patch `../output/community-ia-20261205/communaute-ia.patch` : application vérifiée sans conflit sur `origin/main` (`083b350`), au moyen d’un index temporaire. Le report dans la copie de publication et sa compilation complète ont ensuite réussi. L’index Git habituel et les fichiers d’ateliers/tarifs sont préservés.

L’audit complet `npx --yes npm@11.21.0 audit --audit-level=low` réussit avec zéro vulnérabilité signalée, contre 11 alertes modérées avant correction. Les dépendances directes inutilisées `glob` et `rimraf` ont été retirées. ESLint 10.16.0, config-array 0.23.7 et typescript-eslint 8.74.0 utilisent minimatch 11.0.10, sans nouvel override ni affaiblissement du contrôle CI. Ce résultat décrit les avis connus de l’audit au moment du contrôle; il ne garantit pas une absence générale de vulnérabilité.

Les captures, journaux de compilation et résultats navigateur sont dans `../output/community-ia-20261205/`. Le script navigateur nécessite Playwright installé dans `tmp/community-validation/browser-tools` et Chrome local; cette installation de test est isolée et ne fait pas partie des dépendances déployées.

Les essais de courriel utilisent un fournisseur simulé : ils ne prouvent pas la livraison d’un véritable message. Les essais du lecteur avec des médias de test ne prouvent pas l’accès à chaque média externe en production. Aucune donnée de démonstration ne doit être migrée vers la production.

## Limites connues

Cette livraison vise l’écoute et les vidéos directement dans NOWIS. Elle ne fournit pas de diffusion de spectacles en direct. Les créations sont partagées par lien; la lecture intégrée dépend du format et des possibilités du fournisseur. Un lien externe reste nécessaire lorsqu’une intégration n’est pas disponible.

Les échanges sont actualisés par requêtes périodiques et passent par une validation humaine : leur remise n’est pas instantanée. La qualité et le délai de modération dépendent de la personne qui traite la file. Les fenêtres de lecture des messages et du salon sont bornées; une conservation exhaustive consultable de tout l’historique n’est pas promise.
