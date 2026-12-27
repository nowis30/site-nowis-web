# Fréquentation publique de NOWIS

Le bandeau sous le menu affiche le nombre de passages cumulés et les visiteurs uniques mesurés. Un clic ouvre les compteurs du jour et les dates de début. Le compteur initial a été interrompu le 24 octobre 2026. Ses 84 visites enregistrées restent dans le total de production. Aucun nombre historique de visiteurs distincts ne peut en être déduit.

## Mesure

L’accord facultatif « Compteur NOWIS » est indépendant de Google Analytics. Un ancien choix Google seul ne l’active pas. Le retrait supprime la clé locale. Une page publique visible envoie un signal par minute, à l’ouverture et lors d’un retour au premier plan. Les espaces privés et les liens de documents sont exclus. Les jeux autonomes équipés du script ne lisent qu’un choix déjà exprimé sur le site. Leurs iframes laissent la mesure à la page parente.

Le navigateur partage un UUID aléatoire entre onglets avec Web Locks, pendant au plus 180 jours. En l’absence de verrou, un identifiant valide déjà stocké reste utilisable. Les appareils différents et les identifiants renouvelés comptent séparément. Une visite commence au premier signal et après 30 minutes révolues sans signal. Une visite en cours à minuit compte dans les deux journées de présence, une seule fois dans le cumul. Les journées suivent America/Toronto. Un visiteur revenu deux ou trois fois dans la journée compte une seule fois dans « revenus ».

## Stockage

Les deux tables Prisma existantes suffisent. Pour chaque portée, le compteur original garde ses visites, sa date initiale et sa clé. Le compteur préfixé par browsers: conserve les visiteurs uniques avec le hachage de leur UUID et le dernier signal. Les entrées inactives depuis 180 jours expirent, avec nettoyage au changement de journée suivant. Le compteur préfixé par day: conserve les passages du jour et une ligne par visiteur revenu. Il est remis à zéro lors de la première requête de la journée. Le nombre de visiteurs du jour découle du dernier signal. Le traitement est transactionnel et sérialisable avec reprise sur conflits. Aucune migration de la base existante.

GET /api/site-audience ne rapporte que les agrégats et ne crée aucune visite. POST exige la même origine, un corps JSON de 1 024 octets maximum contenant seulement sessionId et analyticsConsent à true. Le serveur fournit les horodatages. Une panne renvoie 503 sans chiffres de remplacement. La portée site est distincte de chaque aperçu et origine locale. Le stockage fichier de revue exige SITE_AUDIENCE_LOCAL_STORE=1, un hôte loopback et l’absence de VERCEL. Il est mono-processus.

Exécuter npx tsx scripts/site-audience.test.ts pour contrôler les seuils, le changement de jour, la validation des requêtes et le stockage local. Les essais de navigation doivent utiliser une portée de revue pour éviter d’ajouter des visites de test à la production.
