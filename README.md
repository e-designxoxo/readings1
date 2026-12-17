# Fiche de lectures — V4.0.0 · Paper & Ink

Refonte de l'application V3 fournie. Le contenu éditorial (42 ouvrages,
27 sources, 4 semaines, 8 conseils et 12 controverses), les identifiants
des ouvrages et le format des sauvegardes sont conservés sans modification.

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
| tests/ | Tests sans dépendances de la logique et du service worker |

Ni framework, ni npm install, ni compilation, ni police distante. Le système est
conçu pour fonctionner avec les polices présentes sur l'appareil.

## Mise à jour depuis V3

1. Dans V3, ouvrir **Sauvegarde de la progression** et exporter le JSON.
2. Remplacer les fichiers de l'application dans le même dépôt et le même chemin
   (notamment ajouter data.js — ce fichier est nouveau).
3. Pour GitHub Pages, déployer index.html, styles.css, data.js, app.js, sw.js,
   manifest.webmanifest et le dossier icons/. README.md et tests/ sont facultatifs.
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

Les tests couvrent les données, la migration locale, le décompte, les filtres,
la recherche, l'import/export, les erreurs de stockage, le cache et son isolation.
Ils simulent le DOM et le service worker ; ils ne constituent pas une validation
sur un véritable navigateur.

Avant une mise en ligne, contrôler sur iOS Safari et Chromium :
- taille de 360–390 px et grand écran, thèmes clair et sombre ;
- navigation clavier, lecture de la progression, sauvegarde et import ;
- installation, premier chargement en ligne, réouverture hors ligne ;
- migration d'une installation V3 avec progression existante.

Les liens externes et le fond académique n'ont pas fait l'objet d'une nouvelle
vérification documentaire. Les sources distantes exigent Internet.
