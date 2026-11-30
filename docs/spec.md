# Clôture de caisse : spec

## Problème et utilisateurs
Chaque soir, le caissier compare ce qu'il a encaissé (espèces, Wave, Orange Money, carte) aux ventes du système. Sur papier, les écarts sont mal suivis d'un jour à l'autre et le titulaire n'a pas de vue d'ensemble.

- **Caissier :** clôturer sa journée vite, sans erreur de saisie.
- **Titulaire :** valider chaque clôture et retrouver vite, dans tout l'historique, les journées qui posent problème.

## Hypothèses
**Confirmées par le recruteur**
- Une seule caisse et un seul caissier (simplification pour l'exercice).
- Tout écart est signalé, quel que soit son montant : aucune tolérance.
- La justification d'un écart se fait hors de l'app, entre le titulaire et le caissier.
- Le caissier ne voit pas les ventes du système avant de saisir. **Pourquoi :** pour qu'il ne puisse pas ajuster sa saisie au total attendu. Son comptage reste ainsi indépendant.
- Le titulaire peut consulter tout l'historique.

**Mes décisions**
- Le système fournit les ventes **ventilées par moyen de paiement** (espèces, Wave, Orange Money, carte), et non un seul total. *(Laissé à mon choix par le recruteur.)* **Pourquoi :** avec un seul total, une erreur de classement (un paiement Wave saisi en espèces) donnerait un écart nul et passerait inaperçue. La ventilation permet de la repérer et indique au titulaire où chercher.
- Les filtres et la vue d'ensemble de l'historique sont décrits plus bas. *(Laissé à mon choix par le recruteur, qui demande de pouvoir filtrer efficacement pour répondre au problème posé.)*
- Montants en FCFA entiers, sans décimales.
- Le caissier saisit les espèces **hors fond de caisse**.
- Les ventes du système ne comptent que la **part payée par le client** ; le tiers payant (IPM, assurances, mutuelles) en est exclu.
- Données fictives : on part du principe que la pharmacie fonctionne déjà. L'app contient 60 journées ouvrées passées (fermée le dimanche), ventilées par moyen de paiement, avec des écarts variés (manques, excédents, écarts qui se compensent, journées sans écart). Les 10 plus récentes sont écrites à la main pour refléter une officine de quartier à Dakar :
  - entre 300 000 et 600 000 FCFA d'espèces par jour, Wave en deuxième position, Orange Money plus rare, carte marginale et parfois nulle ;
  - des montants multiples de 5 FCFA ;
  - des écarts typiques : erreur de monnaie, billet manquant, paiement Wave saisi en espèces, paiement Wave affiché par le client mais jamais reçu, client ayant payé deux fois.
- Le caissier ne voit jamais les ventes du système, ni avant ni après sa saisie. Après soumission, il voit seulement le message de confirmation, pas ses propres montants.
- Seule la clôture du jour peut être saisie : pas de clôture d'un jour passé.
- La validation d'une journée avec écart ne demande pas de confirmation supplémentaire, puisque la discussion a lieu hors de l'app.
- Avant l'envoi, le caissier relit ses propres montants sur un récapitulatif. **Pourquoi :** une clôture envoyée n'est plus modifiable ; un clic de relecture évite une erreur de frappe définitive. Le récapitulatif ne montre que sa saisie, jamais les ventes du système.
- La date de validation s'affiche en date et heure, au format français (ex. 27/11/2026 08:30).

## Règle de calcul
- **Écart = encaissé − attendu**, pour chaque moyen de paiement. Négatif = **manque**, positif = **excédent**.
- Une journée est « **avec écart** » dès qu'**une ligne** est différente de 0, même si le total est nul. Exemple : espèces −2 000 et Wave +2 000, souvent un paiement Wave enregistré en espèces.
- **Total des écarts** (d'une journée) = somme des valeurs absolues des écarts par ligne. Il est affiché dans l'historique, avec une info-bulle qui l'explique, et sert au tri. Dans l'exemple, il vaut 4 000 et non 0, ce qui évite de cacher les écarts qui se compensent.
- **Écart corrigé** = encaissé + lignes de correction − attendu (voir « Corrections exceptionnelles »). Dès qu'une journée a une correction, c'est l'écart corrigé qui compte partout (type d'écart, total des écarts, filtres, vue d'ensemble), avec la mention « corrigé » ; l'écart d'origine reste affiché dans le détail.
- **Total net** = somme signée des écarts. Il n'apparaît que sur la ligne « Total » du détail d'une clôture (0 dans l'exemple).
- **Type d'écart** d'une journée : *Manque* (au moins une ligne en manque, aucune en excédent), *Excédent* (l'inverse), *Mixte* (au moins une de chaque). Une journée sans écart n'a pas de badge.

## Accueil et rôles
À chaque ouverture, l'app affiche « Qui êtes-vous ? » avec deux cartes : *Je suis caissier* et *Je suis titulaire*. Le rôle choisi est rappelé dans l'en-tête (« Vous êtes : Caissier ») avec un bouton « Changer de rôle » qui ramène à l'accueil. Le rôle n'est pas retenu d'une visite à l'autre : il n'y a pas d'authentification (voir les limites connues).

## Rôles
| | Caissier | Titulaire |
|---|---|---|
| Saisir les 4 montants du jour | Oui | Non |
| Soumettre la clôture | Oui | Non |
| Modifier une clôture soumise | Non | Oui, avec un motif obligatoire (tracé) |
| Voir les ventes du système et les écarts | **Non** | Oui |
| Valider une clôture | Non | Oui |
| Consulter et filtrer tout l'historique | Non | Oui |

## Parcours principal
1. À l'ouverture de l'app, une page d'accueil demande « Qui êtes-vous ? » : caissier ou titulaire. Le caissier choisit son rôle et arrive sur la clôture du jour.
2. Il saisit espèces, Wave, Orange Money et carte (une indication « 2 champs remplis sur 4 » le guide). Aucun total du système n'est affiché.
3. Il relit ses 4 montants sur un récapitulatif (« Corriger » ou « Confirmer l'envoi »), puis envoie. Il voit seulement « Clôture envoyée au titulaire » avec l'heure d'envoi. Sa saisie est verrouillée.
4. Le titulaire arrive sur l'historique. La vue d'ensemble lui indique combien de clôtures sont à valider, et le filtre de statut les isole.
5. Il clique sur une ligne : un panneau de détail montre le tableau attendu / encaissé / écart par moyen de paiement, avec le total.
6. S'il y a un écart, il en parle avec le caissier hors de l'app, puis clique sur « Valider la journée » (sans confirmation supplémentaire), ou sur « Valider et ouvrir la suivante à valider » pour enchaîner les validations.
7. La clôture passe en « validée ».
8. Si le caissier s'aperçoit d'une erreur de saisie, il prévient le titulaire hors de l'app. Le titulaire corrige les montants dans le détail de la clôture, avec un motif obligatoire. La modification est enregistrée dans l'historique de la clôture.

## Historique du titulaire
Le besoin : trouver vite **ce qui reste à traiter** et **ce qui pose problème**, et avoir une **vue d'ensemble** de la période.

- **Vue d'ensemble** (4 cartes chiffrées au-dessus de la liste, calculées sur les journées affichées après filtrage ; « À valider » en orange et « Manques » en rouge quand ils ne sont pas nuls) : nombre de journées, nombre de clôtures à valider, nombre de journées avec écart et total des manques en FCFA (somme des lignes en manque, y compris dans les journées où les écarts se compensent). Ces chiffres sont informatifs : ils ne sont pas cliquables.

- **Avertissement :** si des clôtures à valider sont en dehors de la période choisie, un message le signale (« 1 clôture à valider est en dehors de la période affichée ») avec un bouton « Les afficher ». La période par défaut étant courte, aucune clôture à valider ne passe ainsi inaperçue.
- **Filtres combinables** (les familles se combinent en ET) :
  - Période : 7 derniers jours (par défaut), 30 derniers jours, une année au choix, ou dates personnalisées (du … au …). « 7 / 30 derniers jours » inclut aujourd'hui ; les dates personnalisées sont inclusives. Si la date de début suit la date de fin, un message l'indique et la période n'est pas appliquée. Tout l'historique reste accessible par année ou par dates personnalisées.
  - Statut : tous / à valider / validée.
  - Ajustements : toutes / montants modifiés / avec correction / ni l'un ni l'autre.
  - Type d'écart : tous / avec écart / sans écart / manque / excédent / mixte. « Manque » retient les journées avec au moins une ligne en manque, « excédent » celles avec au moins une ligne en excédent : une journée mixte apparaît dans les deux, et aussi dans « mixte ».
  - Moyen de paiement en écart : espèces, Wave, Orange Money, carte. Choix multiple (cases à cocher dans un menu déroulant), combiné en OU. Combiné au type d'écart, il s'applique à la même ligne : « manque » + « Wave » retient les journées avec un manque **sur Wave**.
- **Tri :** « À valider d'abord » (par défaut : clôtures à valider en tête, puis date la plus récente), date (la plus récente d'abord) ou total des écarts (le plus grand d'abord, puis la plus récente en cas d'égalité).
- **Par défaut :** 7 derniers jours, statut « tous », type d'écart « tous », aucun moyen de paiement coché, tri « À valider d'abord ». Le bouton « Réinitialiser » indique le nombre de filtres actifs et revient à cet état.
- **Disposition :** les filtres tiennent sur une ligne ; le tri est placé juste au-dessus du tableau, avec le nombre de clôtures affichées. Les lignes « À valider » sont marquées d'une barre orange à gauche.
- **Colonnes, dans cet ordre :** Date, Statut, Type d'écart (badge Manque / Excédent / Mixte), Total des écarts, puis Espèces, Wave, Orange Money, Carte. Chaque cellule de moyen de paiement n'affiche que l'écart signé : en rouge avec « − » pour un manque, en bleu avec « + » pour un excédent. Une absence d'écart s'affiche « – » (cellules, type et total), jamais « 0 ».
- **Panneau de détail** (au clic sur une ligne) : voir « États par écran ».
- **Téléphone :** les filtres sont repliés derrière un bouton « Filtres » (avec le nombre de filtres actifs) et passent l'un sous l'autre une fois ouverts ; le tableau défile horizontalement, avec la date figée à gauche et une indication pour faire glisser ; le panneau de détail occupe tout l'écran.

## Analyse de l'activité
Un onglet **« Analyse »**, à côté de « Liste des clôtures », aide le titulaire à lire l'activité de la période. Il utilise les mêmes filtres (période, statut, type d'écart, moyens, ajustements) que la liste : les chiffres concordent toujours. La vue d'ensemble en cartes reste propre à la liste ; l'analyse a ses propres indicateurs.

- **Contexte :** une ligne rappelle la période analysée, le nombre de journées et la période de comparaison (« Du 01/11 au 30/11 · 24 journées · comparaison avec les 30 jours précédents »).
- **À retenir :** deux à trois constats calculés automatiquement, avec un lien d'action : le plus gros manque de la période (« Ouvrir la journée »), le moyen de paiement qui concentre au moins 40 % des écarts (« Voir ces journées »), le jour de la semaine le plus calme (au moins 10 % sous la moyenne, avec au moins 2 journées par jour comparé). Sans aucun écart, un constat positif le dit.

- **4 indicateurs clés**, chacun comparé à la période précédente de même durée (les 7 ou 30 jours précédents, l'année précédente, ou la période personnalisée décalée), avec les mêmes autres filtres :
  - *Encaissé* (corrections comprises) et l'attendu ; la comparaison porte sur la moyenne par journée, car les deux périodes n'ont pas forcément le même nombre de journées. C'est un indicateur d'activité : sa variation est affichée sans jugement.
  - *Écart net* (encaissé − attendu) : « plus proche de 0 » est une amélioration.
  - *Journées sans écart* (part, et « 10 sur 24 ») : variation en points.
  - *Écart moyen par journée* (total des écarts ÷ journées) : une baisse est une amélioration.
  La flèche suit le sens de la variation ; la couleur (vert / rouge) dit si c'est une amélioration, doublée d'un texte pour les lecteurs d'écran. Sans données sur la période précédente, aucune comparaison n'est affichée. Chaque indicateur (sauf « Journées sans écart », valeur oui/non par journée) porte une petite courbe de son évolution jour par jour (masquée sur téléphone).
- **4 graphiques**, regroupés en deux sections (« Jour par jour », « Par moyen de paiement ») :
  - *Manques et excédents par jour* : colonnes de part et d'autre de 0 (manques en rouge sous la ligne, excédents en bleu au-dessus) ;
  - *Encaissements par jour* : colonnes empilées par moyen de paiement ;
  - *Répartition des encaissements* : barre segmentée (part de chaque moyen) et montant par moyen ;
  - *Écarts par moyen de paiement* : manques à gauche, excédents à droite, du moyen le plus touché au moins touché.
- **Aller au détail :** un clic (ou Entrée au clavier) sur une journée d'un graphique jour par jour ouvre son panneau de détail ; un clic sur un moyen de paiement dans « Écarts par moyen » affiche la liste filtrée sur les journées en écart sur ce moyen.
- **Corrections :** les graphiques et indicateurs utilisent l'écart corrigé et l'encaissé corrigé ; le nombre de journées corrigées est signalé.
- **Lisibilité et accessibilité :** une légende pour chaque graphique à plusieurs séries ; infobulle au survol, au toucher et au clavier (flèches gauche/droite) ; un tableau « Voir les données » sous chaque graphique, pour que rien ne soit lisible seulement au survol ; couleurs des moyens de paiement validées (contraste, distinction pour les daltoniens), reprises par les pastilles de l'écran caissier.

## Modifications et historique
- **Qui modifie :** seul le titulaire. Une clôture soumise n'est jamais modifiable par le caissier ; en cas d'erreur, il prévient le titulaire hors de l'application (cohérent avec la justification des écarts hors de l'app). Il n'y a pas de demande de modification ni de renvoi au caissier dans la v1.
- **Comment :** depuis le détail d'une clôture, « Modifier les montants » ouvre les 4 montants encaissés préremplis, avec l'écart recalculé pendant la saisie. Un motif est obligatoire, et au moins un montant doit changer.
- **Clôture validée :** elle reste modifiable ; la modification la rouvre (elle repasse « à valider ») et le titulaire la valide à nouveau.
- **Historique des modifications :** chaque clôture garde la liste de ses événements, du plus récent au plus ancien : soumission par le caissier, modification par le titulaire (montants avant → après, motif, rouverte ou non), validation. Chaque événement est daté (date et heure). Rien n'est effacé : la saisie d'origine du caissier reste lisible.
- **Repérage :** une clôture modifiée porte le badge « Modifiée » dans l'historique et dans son détail, et le filtre « Ajustements » permet de les retrouver.
- **Ventes du système :** l'historique ne contient que des montants encaissés, jamais les ventes. Il n'est visible que du titulaire.

## Corrections exceptionnelles
- **Principe :** le titulaire peut ajouter à une journée une ligne de correction (moyen de paiement, sens « ajouter » ou « retirer de l'encaissé », montant, motif obligatoire), **sans modifier la clôture d'origine**, y compris sur une journée déjà validée. La date de la ligne est celle de la journée ; l'heure d'ajout est enregistrée.
- **Effet sur les écarts :** la correction est incluse dans les écarts (écart corrigé), avec la mention « corrigé » sur la ligne du moyen concerné et sur le total des écarts. Dans le détail, une colonne « Correction » apparaît et chaque écart corrigé rappelle l'écart d'origine.
- **Statut :** inchangé. Une journée validée reste validée ; une journée à valider le reste.
- **Repérage :** badge « Corrigée » dans la liste et le détail ; le filtre « Ajustements » propose : toutes / montants modifiés / avec correction / ni l'un ni l'autre.
- **Historique :** chaque ligne apparaît dans l'historique des modifications de la journée (« Correction ajoutée par le titulaire », date et heure, motif, montant).
- **Pas de suppression :** une ligne de correction est définitive ; pour annuler une erreur, on ajoute la ligne inverse. L'historique reste ainsi complet.
- **Différence avec « Modifier les montants » :** la modification change la clôture (et rouvre une clôture validée) ; la correction s'ajoute à côté. Les deux coexistent ; le titulaire choisit selon le cas.
- **Stockage :** les corrections sont enregistrées à part, avec les ventes du système, dans le code du titulaire ; le caissier ne les charge jamais.
- **Étape suivante (hors v1) :** une demande de correction côté caissier.

## États par écran
**Saisie (caissier)**
- *Normal :* formulaire vide, prêt à saisir (clavier numérique sur téléphone, unité FCFA à côté de chaque champ, rappel « hors fond de caisse » sous Espèces). Un montant valide est remis en forme en quittant le champ (« 450000 » devient « 450 000 »).
- *Erreur :* champ vide, montant négatif, décimal ou non numérique. Le message s'affiche sous le champ et la soumission est bloquée. Le 0 est accepté ; « 50 000 » avec espaces (normales ou insécables) est compris. Le point et la virgule sont refusés, car ils signalent un montant décimal (« 50.000 » est donc refusé). Pas de plafond. Les lettres et symboles ne peuvent pas être tapés ni collés ; le signe moins, la virgule et le point restent possibles pour afficher un message explicite. Les messages s'affichent à la vérification (pas en quittant un champ, pour ne pas décaler le bouton sous le doigt) et disparaissent dès que le champ est corrigé ; le curseur se place sur le premier champ en erreur.
- *Récapitulatif :* les 4 montants et leur total, avec « Corriger » (retour au formulaire, valeurs conservées) et « Confirmer l'envoi ».
- *Envoyée :* coche verte, « Clôture envoyée au titulaire. » et « Envoyée le 30/11/2026 à 19:24 » (sa propre heure d'envoi, jamais les ventes).
- *Déjà soumise :* « La clôture du jour a déjà été envoyée ». Aucune nouvelle saisie possible.

**Panneau de détail d'une clôture (titulaire)**
- *Contenu :* date, statut, badge d'écart, tableau attendu / encaissé / écart par moyen de paiement (montants en FCFA) avec une ligne Total (total net), total des écarts, date et heure de soumission. Il se ferme avec ✕, Échap ou un clic en dehors.
- *En attente de validation :* bouton « Valider la journée » et, s'il reste d'autres clôtures à valider, « Valider et ouvrir la suivante à valider ».
- *Navigation :* « ← Précédente / Suivante → » (et les flèches du clavier) parcourent les clôtures dans l'ordre de la liste affichée, avec la position (« 2 / 5 »).
- *Écart détecté :* badge Manque, Excédent ou Mixte, lignes concernées mises en évidence avec « manque » ou « excédent ».
- *Clôture validée :* « Validée le 27/11/2026 à 08:30 », plus de bouton de validation ; « Modifier les montants » reste possible et rouvre la clôture.
- *Modification :* formulaire des 4 montants préremplis, attendu rappelé et écart recalculé à chaque saisie, motif obligatoire ; messages « Indiquez le motif… » et « Aucun montant n'a changé ».
- *Historique des modifications :* en bas du détail, la liste datée des événements.

**Historique (titulaire)**
- *Vide :* « Aucune clôture pour l'instant ».
- *Filtre sans résultat :* « Aucune journée ne correspond à ces filtres », avec un bouton « Réinitialiser les filtres ».

## Critères d'acceptation
1. Étant donné un caissier sur l'écran de saisie, alors aucun total du système n'est affiché.
2. Étant donné 50 000 FCFA saisis en espèces pour 52 000 attendus, quand le titulaire ouvre la clôture, alors la ligne espèces affiche −2 000 FCFA (manque).
3. Étant donné espèces −2 000 et Wave +2 000, alors le total affiche 0, la journée est marquée « avec écart » et son total des écarts vaut 4 000.
4. Étant donné des montants égaux aux ventes du système, alors aucun écart n'est signalé.
5. Étant donné un champ vide, négatif, décimal ou non numérique, quand le caissier soumet, alors la soumission est bloquée avec un message sous le champ. Un 0 est accepté.
6. Étant donné une clôture déjà soumise pour aujourd'hui, quand le caissier ouvre l'app, alors il voit « déjà soumise » et ne peut ni la modifier ni en créer une autre.
7. Étant donné une clôture soumise, quand le titulaire la valide, alors son statut passe à « validée », la date de validation s'affiche et elle ne peut plus être validée une seconde fois.
8. Étant donné les filtres « à valider » et « avec écart », alors seules les journées qui remplissent les deux conditions sont affichées.
9. Étant donné le filtre « moyen de paiement en écart = Wave », alors seules les journées avec un écart sur Wave sont affichées.
10. Étant donné le tri par total des écarts, alors la journée avec le plus grand total des écarts apparaît en premier.
11. Étant donné un filtre sans résultat, alors un message explicite et un bouton de réinitialisation s'affichent.
12. Étant donné un écart de 25 FCFA sur une seule ligne, alors la journée est marquée « avec écart » (aucune tolérance).
13. Étant donné une journée avec espèces −2 000 et Wave +2 000, alors elle porte le badge « Mixte » et apparaît avec le filtre « manque » comme avec le filtre « excédent ».
14. Étant donné les filtres « manque » et « Wave », alors une journée avec un manque sur les espèces et un excédent sur Wave n'est pas affichée.
15. Étant donné le filtre « moyen de paiement en écart = Wave ou Orange Money », alors les journées avec un écart sur l'un ou l'autre sont affichées.
16. Étant donné le filtre « 7 derniers jours », alors la journée d'aujourd'hui et celle d'il y a 6 jours sont incluses, celle d'il y a 7 jours ne l'est pas.
17. Étant donné une liste filtrée contenant une journée à espèces −2 000 / Wave +2 000 et une journée à carte −500, alors la vue d'ensemble affiche 2 journées avec écart et des manques de −2 500 FCFA.
18. Étant donné l'arrivée du titulaire sur l'historique, alors les 7 derniers jours s'affichent, les clôtures à valider en tête puis par date décroissante.
19. Étant donné une clôture à valider plus ancienne que la période affichée, alors un avertissement le signale et « Les afficher » la fait apparaître.
20. Étant donné une journée sans écart, alors sa ligne affiche « – » dans le type d'écart, le total des écarts et chaque moyen de paiement.
21. Étant donné une clôture soumise, quand le caissier revient sur l'app, alors aucune action ne lui permet de la modifier.
22. Étant donné une clôture à valider, quand le titulaire modifie un montant avec un motif, alors les écarts sont recalculés, la clôture porte le badge « Modifiée » et l'historique affiche la date, le motif et le montant avant → après.
23. Étant donné une modification sans motif ou sans changement de montant, alors l'enregistrement est bloqué avec un message.
24. Étant donné une clôture validée, quand le titulaire la modifie, alors elle repasse « à valider » et l'historique indique « Rouverte et modifiée par le titulaire ».
25. Étant donné le filtre « Ajustements = montants modifiés », alors seules les clôtures modifiées par le titulaire sont affichées.
26. Étant donné une journée à espèces −2 000, quand le titulaire ajoute une correction « + 2 000 espèces » avec un motif, alors la clôture d'origine garde 450 000 encaissés, l'écart corrigé vaut 0 avec la mention « corrigé (origine −2 000) » et la journée porte le badge « Corrigée ».
27. Étant donné une journée validée, quand le titulaire ajoute une correction, alors elle reste « validée ».
28. Étant donné une correction sans montant, avec un montant nul ou sans motif, alors l'ajout est bloqué avec un message.
29. Étant donné une correction, alors le total des écarts, le type d'écart, les filtres et la vue d'ensemble utilisent l'écart corrigé, et l'historique de la journée affiche la ligne (date, heure, motif, montant).
30. Étant donné l'onglet « Analyse », alors 4 indicateurs et 4 graphiques s'affichent, calculés sur les mêmes journées filtrées que la liste.
31. Étant donné une période précédente avec des données, alors chaque indicateur affiche sa variation, avec une flèche qui suit le sens de la variation et une couleur qui dit s'il s'agit d'une amélioration (l'encaissé étant comparé par journée, sans jugement).
32. Étant donné un graphique, alors un tableau « Voir les données » donne les mêmes valeurs, et l'infobulle s'obtient au survol comme au clavier.
33. Étant donné une journée corrigée, alors les graphiques utilisent l'écart corrigé.
34. Étant donné l'onglet « Analyse », alors l'encadré « À retenir » donne le plus gros manque de la période avec un lien qui ouvre la journée.
35. Étant donné un graphique jour par jour, quand le titulaire clique sur une journée (ou appuie sur Entrée), alors son détail s'ouvre ; quand il clique sur un moyen dans « Écarts par moyen », alors la liste s'affiche filtrée sur ce moyen.

## Ce que je ne fais pas, et pourquoi
- **Justification ou commentaire dans l'app :** la justification se fait hors de l'app (confirmé). Le motif d'une modification n'en est pas une : il explique pourquoi les montants ont changé, pour la traçabilité.
- **Modification par le caissier, demande de modification ou renvoi au caissier :** une clôture soumise n'est pas modifiable par le caissier. En cas d'erreur, il prévient le titulaire hors de l'application, ce qui est cohérent avec la réponse du recruteur (la justification se fait hors de l'app). Le titulaire corrige lui-même, et chaque correction est tracée.
- **Tiers payant, fond de caisse, autres moyens de paiement (Free Money, chèque) :** je les traite par hypothèse pour garder un calcul simple et vérifiable.
- **Plusieurs caisses ou caissiers, vraie authentification, backend, export comptable :** hors du périmètre de l'exercice.
- **Chiffres cliquables dans la vue d'ensemble** (un clic appliquerait le filtre correspondant) : reporté. Les filtres suffisent pour une première version, et ce raccourci soulevait des questions (garder ou remplacer les autres filtres ?).
- **Clôture d'un jour oublié et signalement des jours sans clôture :** si le caissier oublie un soir, la journée n'apparaît nulle part. À traiter dans une version suivante.

## Limites connues
Les données restent dans le navigateur (localStorage) et le rôle se choisit avec un simple sélecteur. Le code de l'espace caissier ne lit ni ne charge les ventes du système, mais celles-ci restent stockées dans le même navigateur : le masquage n'est pas sécurisé. En production, il devrait être appliqué côté serveur.