# Builder Pain 3000 — laboratoire v0.1

Prototype volontairement indépendant du site en production. Ouvrir `index.html` dans un navigateur moderne (page autonome, y compris via fichier local). Aucun accès réseau, aucune requête API, aucune écriture Cloudflare. Les tarifs intégrés sont **fictifs**. On peut importer un instantané JSON des dix réponses marché existantes, sans lancer de collecte. Le coût de la pilule est manuel car le bloc food du Worker actuel ne le comporte pas.

## Objectif
Maximiser les dégâts par jour sous pilule sous la contrainte bilan net >= seuil choisi. Chaque équipement est distingué par son code et ses caractéristiques exactes, non par la rareté seule. Les niveaux de compétence partagent un budget (4 points par niveau de joueur, moins les points économiques réservés manuellement; le coût d'un niveau est son numéro). Modèle limité aux joueurs de niveau 10–50 pour cette phase. Le moteur peut signaler qu'aucune solution viable n'a été trouvée, sans affirmer qu'aucune solution n'existe.

## Validation
`node --test builder/engine.test.mjs` depuis la racine.
Après modification du moteur ou de la page, `node builder/build.mjs` régénère index.html depuis template.html et engine.mjs.

## Sources et hypothèses
- Ultimus Guidus, édition 25/12/2026 : barres pleines avant la pilule, huit heures de régénération, objectif d'équilibre avec les revenus de toutes activités.
- Pain 3000: simulateur.html (8f4ce0fabc0f7cb005af0c0be843e599454ad841), marche.html (00b2490e96aec4dff6fec34863119e3741537456), modèle d'usure, de ferraille, des caisses et paliers d'armure.
- Worker marché (3e6ba1bc62dab25208c8cc0c43530c722ef7b881): structure des prix par roll, marqueurs provisional et priceStale, 9 ventes moins les 3 moins chères, groupes KV. Le moteur n'appelle pas ce Worker.
- Guide communautaire Fight Skills Mechanics Guide (https://warera.io/en/articles/fighting-skills-mechanics-guide-ca4d94), version antérieure à celle du 31/12/2026 : courbes provisoires des compétences, overflow, multiplicateurs. Vérification avec les valeurs actuelles du jeu indispensable.
- Documentation publique de Warera Intel (https://intel.warera.wiki/builder) : référence fonctionnelle uniquement. Aucune reprise de son interface ou de son code.
- Réserve de santé moyenne : 1,8 × max HP + aide + nourriture (faim entière sur 18 heures équivalentes), moins 10 HP par prudence. Espérance des frappes calculée avec esquive et palier d'armure, non une simulation discrète des sessions.
- Prix de la ferraille et des caisses valorisés au taux de revente paramétré. Les primes sont supposées proportionnelles; le butin de classement, les revenus entreprises et autres activités sont regroupés dans un revenu net manuel. Coût initial d'achat d'un set présenté à part de l'usure quotidienne.
- Les paliers bas historiques, mesurés en test et théoriques sont repris sans extrapoler des statistiques de vente. À valider en production les seuils vérifiés seulement en version test.
- Recherche stochastique à graine fixe sur les rolls individuels; ne garantit pas l'optimum global. Une configuration viable calculée reste une estimation, non une garantie de bénéfice réel.

## Suite avant déploiement
1. Confirmer les coefficients actuels des skills, les maîtrises post-niveau 50, les bonus stratégiques, la journée de combat et la durabilité.
2. Comparer les résultats à des profils réels et aux observations en jeu.
3. Brancher uniquement une lecture d'instantané de prix existant, mise en cache côté client; aucune nouvelle tâche planifiée. Attention: la route GET actuelle a un fallback qui peut demander le catalogue à WarEra et l'écrire en KV si une définition est absente. Prévoir une lecture stricte sans ce fallback pour le builder.
4. Ajouter le volet simulation économique avancée, le mode sous malus et les choix de maîtrise une fois les règles confirmées.

## Étape 1 — vérifier les dégâts
Ouvrir `degats.html` localement avant de valider la reconstruction des caractéristiques à partir des skills. Saisir l'attaque effective déjà affichée par le jeu (avec les bonus personnels mais sans le bonus de bataille), le bonus de bataille à part, la précision, la chance de critique et le bonus de dégâts critiques. Le module affiche les trois types de frappe et leur probabilité. Les valeurs observées, si saisies, donnent des écarts. La fonction pure `damagePerHit` est directement utilisée par le moteur du Builder et comparée à la formule actuelle de simulateur.html par 432 combinaisons de paramètres. La parité du modèle mathématique n'est pas une validation des règles du jeu (arrondis, coups ratés, overflow, coefficients actuels). Aucun accès réseau.

## Référentiel des grades militaires
`military-ranks.json` contient les 120 numéros de grade, seuils affichés de dégâts cumulés et bonus, relevés dans le [wiki WarEra](https://warera.wiki/en/military-rank) le 31/12/2026. Les grades 99 à 104 concordent avec la capture du jeu. Attention : les seuils du wiki sont affichés en milliers, millions ou milliards et peuvent être arrondis. Ne pas déduire le grade définitif d'un compteur de dégâts proche de ces bornes avant validation des valeurs brutes du jeu. Le bonus d'un grade connu peut être utilisé directement. Aucune nouvelle collecte ni requête de production. Vérification du référentiel : `node --test builder/military-ranks.test.mjs`.

## Reconstitution du personnage — vérifications du 31/12/2026
Les neuf caractéristiques de compétence et les 190 points de combat concordent sur le profil de niveau 50 observé (10 points économiques supplémentaires). Les bonus stratégiques sont calculés localement selon la note de version officielle [0.28.1-beta](https://warera.io/en/articles/v0-28-1-beta-6917aa) : seuils de 1, 4 et 9 exemplaires. Le profil de test (charbon 5, diamants 6, uranium 0) donne bien +10 précision et +20 santé. Le grade 101 correspond à +62,5%.
Les gants 10, 24 et 25 produisent respectivement 258, 298 et 300 d'attaque affichée sous malus. Un arrondi avant l'application du malus, puis à la fin, est compatible avec ces trois observations, mais l'ordre exact des arrondis n'est pas établi. Le moteur conserve le calcul brut. Mesures de dégâts avec gants 24 et bonus de bataille déclaré +15% : normales 375, 358; critiques ~1280, ~1370, ~1390. Hypothèse d'un facteur aléatoire 1–1,10 non confirmée — pas de modification des dégâts moyens à ce stade. Ne pas traiter les critiques abrégés comme des valeurs exactes.

## Arbitrage entreprises et combat
Le joueur possède deux places d'entreprises au niveau 0, puis une place de plus par niveau. La capture niveau 3 / limite 5 et la documentation publique du builder Intel concordent. `companyPlans` examine chaque niveau utile et retient les sociétés déjà possédées les plus bénéficiaires selon les bénéfices nets journaliers saisis manuellement (ni achat de société, ni désactivation réelle). Chaque niveau de limite coûte le nombre de points triangulaire habituel, déduit du budget disponible pour le combat. Chaque limite reçoit la même recherche heuristique de dégâts à l'équilibre. Le bilan inclut ce bénéfice séparément des autres revenus. Les sociétés non bénéficiaires ne sont pas retenues dans ce modèle; lorsqu'une entreprise ait une utilité stratégique non économique, sa valeur est à renseigner explicitement ou le modèle doit être affiné. Les points des compétences gestion, énergie et production sont réservés manuellement à ce stade : leur rendement doit être modélisé ultérieurement, en évitant de compter les revenus existants deux fois. Les prix de démonstration restent fictifs.
