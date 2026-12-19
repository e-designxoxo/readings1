# Fiche de lectures — V5.3.1 · Édition — Atmosphère

Refonte visuelle et ergonomique fondée sur l'identité éditoriale de V4.
Le contenu, les identifiants, les textes académiques et les sauvegardes sont
conservés. Ni nouveau framework ni dépendance réseau pour l'interface.

## Couverture photographique

La couverture s’étend désormais sur toute la largeur de la fenêtre, sans
modifier la largeur éditoriale des autres vues. Le visuel `assets/hero-paris.webp` est une création photographique
générée, inspirée d'une atmosphère aérienne parisienne, et non une photographie
documentaire. Il est compressé en WebP, stocké localement et précaché. La
couverture garde le titre et la progression en HTML accessible ; le voile
de contraste est en CSS et un fond uni fonctionne si l'image ne se charge pas.
Deux voiles nuageux légers dérivent automatiquement en périphérie (54 et 69 s),
sans JavaScript d’animation ni ressources distantes. Un bouton permet de
mettre le mouvement en pause ; `prefers-reduced-motion` désactive l’animation.

## Vue d’ensemble interactive

- Bibliothèque : progression lue / total pour chacun des huit domaines.
  Les valeurs se mettent à jour à chaque lecture cochée ou importée.
- Sources : nombre exact de sources par domaine, avec un filtre de domaine
  supplémentaire dans le panneau existant.
- Les graphiques sont repliés par défaut et représentent le catalogue complet,
  indépendamment de la recherche. Cliquer sur une ligne sélectionne son domaine,
  cliquer de nouveau le retire ; les filtres natifs restent synchronisés.
- Les valeurs et noms des domaines sont explicites, sans dépendance exclusive
  aux couleurs. Navigation au clavier, thème clair/sombre et mise en page
  responsive restent pris en charge.

## Accès aux lectures

Chaque ouvrage comporte un lien d’accès à son texte, à son édition ou à une
notice documentaire, selon ce qui a pu être identifié. La langue est indiquée
lorsqu’elle est connue. Les notices et éditions commerciales peuvent exiger
un abonnement, un achat ou un accès institutionnel. Les éditions disponibles
peuvent différer de celles du classeur : vérifier la pagination et les chapitres.

Les 27 sources A sont également accessibles depuis les ouvrages E auxquels
elles sont associées. Ouvrir « Sources liées » affiche titre, auteur, accès
et usage. Un clic sur la référence ouvre le document dans un nouvel onglet ;
la case « lu » reste indépendante. L’index Sources conserve les précautions
et offre un retour direct aux ouvrages concernés. La recherche Bibliothèque
accepte aussi les identifiants A et titres des sources liées.

Les liens des ouvrages sont conservés dans `BOOK_ACCESS` (data.js), sans
modifier `READING_DATA`. Les destinations ont été repérées à partir de résultats
de recherche, sans garantie de disponibilité permanente ni de libre accès.
L’application reste utilisable hors ligne, mais l’accès aux documents distants
nécessite Internet.

## Navigation

| Destination | Contenu |
|---|---|
| Accueil | Progression, prochaine lecture fondamentale non lue, raccourcis |
| Plan | Les quatre semaines |
| Bibliothèque | Titres, auteurs, priorités, passages et accès documentaires groupés par domaine |
| Sources | Références, regroupées par domaine ; détails à ouvrir à la demande |
| Étude | Méthode, droit positif, controverses |
| Sauvegarde | Import/export, accessible depuis l'accueil et la bibliothèque |

Le menu horizontal reste toujours accessible. Chaque vue a une adresse
(par exemple `index.html#bibliotheque`) et fonctionne hors ligne avec le
même shell. Les 42 ouvrages et 27 sources restent accessibles via la recherche,
les filtres et la pagination (8 entrées par page, 6 controverses par page).
Les filtres sont repliés par défaut ; le nombre et le libellé de ceux qui sont
actifs sont visibles, et le bouton Réinitialiser ne supprime pas la recherche.
Les domaines disposent de libellés explicites, distincts des trois priorités.

Le choix de thème Auto / Clair / Sombre est mémorisé sur l'appareil, séparément
de la progression. Le thème Auto suit le système. Les couleurs de priorité
utilisent des couples fond/texte distincts dont les contrastes ont été vérifiés.

La suggestion d'accueil conserve la première lecture fondamentale non cochée
selon l'ordre initial, puis la première lecture restante. L'impression porte
sur la vue et la page de résultats actuellement affichées.

## Démarrage

Ouvrir `index.html` dans un navigateur moderne suffit pour consulter la fiche,
effectuer des recherches et cocher les ouvrages. La persistance sous
`file://` dépend du navigateur : privilégier un serveur local.

### Serveur local / installation PWA

À la racine du dossier :

```bash
python3 -m http.server 8080
```

Ouvrir `http://localhost:8080` sur Chrome ou Edge pour tester, puis installer
l'application si le navigateur propose cette option. En production, utiliser
HTTPS. Le service worker requiert un contexte sécurisé (localhost est admis).

## Structure

| Fichier | Responsabilité |
|---|---|
| index.html | Sémantique, sections, structure de la page, contrôles |
| styles.css | Tokens de design, thèmes, composants, responsive, impression |
| data.js | Données éditoriales et identifiants stables, champs nommés |
| app.js | Rendu, recherche, filtres, progression, sauvegardes |
| sw.js | Cache applicatif hors ligne, isolé par installation et version |
| manifest.webmanifest | Installation et identité PWA |
| icons/ | Icônes d'origine optimisées, inchangées visuellement |
| assets/ | Image de couverture WebP, locale et hors ligne |
| tests/ | Tests sans dépendances de la logique et du service worker |

Ni framework, ni npm install, ni compilation, ni police distante. Le système fonctionne avec les polices présentes sur l'appareil.

## Mise à jour depuis V3, V4 ou V5

1. Dans votre ancienne version, ouvrir **Sauvegarde de la progression** et exporter le JSON.
2. Remplacer les fichiers de l'application dans le même dépôt et le même chemin
   (ajouter data.js si vous venez de V3).
3. Pour GitHub Pages, déployer index.html, styles.css, data.js, app.js, sw.js,
   manifest.webmanifest et les dossiers icons/ et assets/. README.md et tests/ sont facultatifs.
4. Visiter le site en ligne ; laisser le nouveau cache se préparer.
5. Fermer tous les onglets et fenêtres PWA de l'ancienne version, puis rouvrir
   l'application. Le nouveau service worker ne prend pas brutalement le contrôle
   d'une page encore ouverte. Une visite en ligne supplémentaire peut être
   nécessaire pour déclencher ou terminer la vérification de mise à jour.

L'adresse de production d'origine est indiquée dans le README V3 :
`https://e-designxoxo.github.io/readings1/`.
Aucune publication ou modification de ce dépôt n'a été effectuée ici.

La clé localStorage `lect-dec26` et le format JSON
`{"v":1,"done":["E01","E02"]}` sont préservés.
La progression est conservée lorsque l'origine du site reste la même et que le
stockage navigateur est disponible. Ne pas supprimer les données du site sans
avoir exporté la progression. Sur un autre appareil ou une autre origine,
importer le JSON. Les imports fusionnent les identifiants valides et ne peuvent
pas décocher un ouvrage déjà lu.

## Maintenance

- Modifier les entrées dans data.js, jamais les identifiants E déjà utilisés.
- Les décomptes de progression résultent du contenu, pas d'un total JS figé.
- Les couleurs de domaine et de priorité sont distinctes : --d-* / --p*.
- Les anciennes classes .t, .a, .r, .p restent des alias CSS.
- Pour chaque publication qui modifie un fichier du cache, incrémenter RELEASE
  dans sw.js. Ne pas supprimer les caches d'autres applications.
- Les tests contiennent une empreinte de référence garantissant la conservation
  des données V3. Si le catalogue change volontairement, actualiser la référence
  de test et les décomptes attendus après validation du contenu.

## Vérification

Depuis la racine (Node.js 18 ou ultérieur ; aucune installation npm) :

```bash
node --check data.js
node --check app.js
node --check sw.js
node tests/app.test.cjs
node tests/sw.test.cjs
```

Les tests couvrent les routes, les liens directs, la pagination, les données,
la migration locale, le décompte, les graphiques interactifs, la commande de pause,
les filtres repliés, les thèmes, la recherche, l'import/export,
les erreurs de stockage, le cache et son isolation.
Ils simulent le DOM et le service worker ; ils ne constituent pas une validation
sur un véritable navigateur.

Avant une mise en ligne, contrôler sur iOS Safari et Chromium :
- taille de 320–390 px et grand écran, thèmes Auto, Clair et Sombre ;
- navigation clavier, Retour/Avancer, masthead fixe, panneau de filtres, pagination, sauvegarde et import ;
- installation, premier chargement en ligne, réouverture hors ligne ;
- migration d'une installation V3 avec progression existante.

Les sources A existantes et le fond académique n’ont pas été réévalués. Les nouveaux liens E ont été identifiés par recherche documentaire, sans test de téléchargement ni contrôle d’édition exhaustif.
