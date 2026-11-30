# Clôture de caisse

Application web de clôture de caisse quotidienne pour une pharmacie. Le soir, le **caissier** saisit ce qu'il a encaissé (espèces, Wave, Orange Money, carte) **sans voir les ventes du système**. Le **titulaire** compare ensuite l'attendu et l'encaissé, valide chaque clôture et retrouve dans l'historique les journées qui posent problème.

- **Essayer en ligne, sans rien installer :** https://fatimacamara015-dev.github.io/cloture-caisse/ (les données restent dans votre navigateur).
- La spec complète (problème, hypothèses confirmées, décisions, critères d'acceptation) est dans [`docs/spec.md`](docs/spec.md).
- La vérification des 20 critères d'acceptation est dans [`docs/verification.md`](docs/verification.md).

## Lancer le projet

Prérequis : Node.js 22.12 ou plus récent (ou Node 24).

```bash
npm install
npm run dev      # application sur http://localhost:5173
npm test         # tests unitaires (Vitest)
npm run build    # vérification TypeScript + version de production dans dist/
npm run lint     # analyse statique (oxlint)
```

Il n'y a pas de backend : les données sont stockées dans le navigateur (`localStorage`).

**Publication.** Le workflow `.github/workflows/pages.yml` lance les tests, le lint et le build sur chaque pull request, puis publie `dist/` sur GitHub Pages à chaque fusion dans `main`. Le chemin `/cloture-caisse/` est défini dans `vite.config.ts` pour le build et pour `npm run preview`, qui reproduit donc la version en ligne.

## Essayer l'application

1. **Choisir le rôle** sur la page d'accueil (« Qui êtes-vous ? ») : *caissier* ou *titulaire*. Il n'y a pas d'authentification ; « Changer de rôle », dans l'en-tête, ramène à l'accueil.
2. **Côté caissier**, saisir les 4 montants du jour, relire le récapitulatif, puis confirmer. La clôture est alors verrouillée.
3. **Côté titulaire**, la clôture du jour apparaît en tête de l'historique, « à valider ». Un clic sur la ligne ouvre le détail (attendu / encaissé / écart) ; « Valider et ouvrir la suivante à valider » permet d'enchaîner les validations. Deux façons de corriger une erreur signalée par le caissier, toujours avec un motif obligatoire : « Modifier les montants » change la clôture (badge « Modifiée »), « Ajouter une correction » ajoute une ligne à côté sans toucher la clôture d'origine, même validée (badge « Corrigée », écart corrigé). Tout est conservé dans l'historique de la journée.
4. L'onglet **« Analyse »** de l'espace titulaire donne 4 indicateurs clés (encaissé, écart net, journées sans écart, écart moyen), comparés à la période précédente, et 4 graphiques (manques et excédents par jour, encaissements par jour et par moyen, répartition des encaissements, écarts par moyen). Un encadré « À retenir » résume les constats clés (plus gros manque, moyen qui concentre les écarts, jour le plus calme) ; un clic sur une journée d'un graphique ouvre son détail, un clic sur un moyen filtre la liste. Les graphiques sont dessinés en SVG, sans librairie, avec un tableau « Voir les données » sous chacun.
5. Le lien **« Réinitialiser »**, en bas de page, efface tout et recharge le jeu de démonstration.

**Données de démonstration.** On part du principe que la pharmacie fonctionne déjà. À la première ouverture de l'espace titulaire, l'app charge 60 journées ouvrées passées (fermée le dimanche). Les 10 plus récentes sont écrites à la main pour couvrir les cas réels : aucun écart, erreur de monnaie, billet manquant, paiement Wave saisi en espèces, paiement jamais reçu, client ayant payé deux fois. Les autres sont générées de façon déterministe. La journée du jour reste libre pour la saisie du caissier.

## Règle de calcul

Pour chaque moyen de paiement, **écart = encaissé − attendu** (+ les éventuelles lignes de correction du titulaire, avec la mention « corrigé ») : négatif = manque, positif = excédent. Une journée est « avec écart » dès qu'une ligne est différente de 0, sans tolérance. Le **total des écarts** est la somme des valeurs absolues. Ainsi, espèces −2 000 et Wave +2 000 donnent 4 000, et non 0 : les écarts qui se compensent ne sont pas masqués.

## Organisation du code

```
src/
  domain/      Règles métier pures, sans React : types, calcul des écarts, lecture des montants, dates, format fr-FR
  storage/     Accès au localStorage ; closuresStore ne contient que la saisie du caissier
  caissier/    Écran de saisie et sa validation
  titulaire/   Historique, filtres, tri, panneau de détail, ventes du système, données de démo
  ui/          Icônes SVG et pastilles des moyens de paiement
  Accueil.tsx  Page « Qui êtes-vous ? »
  App.tsx      En-tête, choix du rôle ; chaque espace est chargé à la demande
```

### Le caissier ne reçoit jamais les ventes du système

C'est la contrainte centrale de l'exercice : le comptage du caissier doit rester indépendant. Sans backend, elle est tenue par trois mécanismes :

- **Stockage séparé.** Les clôtures du caissier et les ventes du système sont dans deux clés distinctes. Seul le code du titulaire lit ou écrit les ventes.
- **Chargement séparé.** `App.tsx` charge chaque espace avec `React.lazy`. Le code des ventes, des écarts et des données de démo n'est jamais téléchargé quand on est caissier.
- **Règle de lint.** Dans `.oxlintrc.json`, `no-restricted-imports` interdit à `src/caissier/` d'importer `titulaire/`, les ventes ou le calcul des écarts. Une erreur de développement est donc bloquée avant d'arriver à l'écran.

Ce masquage n'est pas une sécurité : les ventes restent dans le même navigateur. En production, il faudrait l'appliquer côté serveur (voir les limites connues dans la spec).

## Choix techniques

| Choix | Raison |
|---|---|
| React 19 + TypeScript + Vite | Imposés par l'exercice ; Vite pour un démarrage et un build rapides. |
| Aucune dépendance en plus de `react` et `react-dom` | Ni routeur (la navigation se fait par état), ni librairie d'interface, de dates ou de formulaires. Les formats fr-FR utilisent `Intl`, le panneau de détail l'élément natif `<dialog>`. |
| Vitest (développement uniquement) | Tests des règles métier, des filtres, du tri et de la validation, sans navigateur. |
| Logique séparée de l'affichage | Les règles (`domain/`, `titulaire/historique.ts`, `caissier/saisie.ts`) sont des fonctions pures, testées directement. Les composants React se contentent d'afficher. |
| Montants en entiers FCFA | Pas de décimales, donc pas d'erreur d'arrondi. La saisie accepte « 50 000 » et refuse virgule, point et lettres. |
| Adapté au téléphone | Filtres repliés derrière un bouton, vue d'ensemble en 2 × 2, tableau qui défile avec la date figée, détail en plein écran, grands champs de saisie. |
| Identité visuelle | Vert « pharmacie » pour l'identité et les actions ; le bleu est réservé aux excédents, le rouge aux manques, l'orange à ce qui reste à valider. « Pharmacie du Quartier » est un nom fictif. |

`vite.config.ts` contient une configuration `server` (écoute en IPv4 et adresse `*.app.github.dev` autorisée). Elle sert uniquement à ouvrir le serveur de développement depuis GitHub Codespaces.

## Tests

Les 111 tests Vitest couvrent :

- **Le calcul :** écarts par ligne, total des écarts, total net, types Manque / Excédent / Mixte, absence de tolérance (25 FCFA).
- **La saisie :** espaces, 0, champs vides, négatifs, décimaux et non numériques ; lettres filtrées à la frappe.
- **Le stockage :** une seule clôture par jour, validation horodatée, modification par le titulaire (motif obligatoire, réouverture d'une clôture validée, historique avant/après), lecture des anciennes données, tolérance aux données corrompues.
- **L'analyse :** encaissé corrigé par jour, indicateurs, période précédente, répartition et écarts par moyen, constats « À retenir », tendances, graduations des axes.
- **Les corrections exceptionnelles :** motif obligatoire, montant non nul, écart corrigé, clôture d'origine et statut inchangés, filtres.
- **L'historique :** filtres combinés, OU entre moyens de paiement, bornes des périodes, trois tris, vue d'ensemble, état vide, nombre de filtres actifs, navigation précédente / suivante / suivante à valider.
- **Les données de démo :** 60 journées sans dimanche, journées écrites à la main, montants multiples de 5.

L'interface elle-même a été vérifiée dans un navigateur, sur ordinateur et en largeur téléphone : voir [`docs/verification.md`](docs/verification.md).

## Hors périmètre

Ce qui n'est volontairement pas fait, et pourquoi, est détaillé dans la spec : justification des écarts dans l'app, modification par le caissier ou renvoi au caissier, plusieurs caisses, authentification, backend, export comptable, clôture d'un jour oublié.
