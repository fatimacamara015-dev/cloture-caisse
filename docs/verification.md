# Vérification des critères d'acceptation

Chaque critère de [`spec.md`](spec.md) a été vérifié de deux façons :

- **Test automatique** (Vitest, `npm test`) : la règle est testée sans navigateur. Ces tests ne dépendent pas de la date du jour.
- **Interface** : le critère a été rejoué dans un navigateur (Chromium, 1280 px), en partant chaque fois d'un stockage vide et en suivant le vrai parcours (saisie côté caissier, puis contrôle côté titulaire). Pour les critères 2 et 4, les ventes du jour ont été fixées aux valeurs de la spec avant la saisie.

Vérification faite le lundi 30/11/2026. Critères 1 à 29 : rejoués dans l'interface avant l'ajout de l'onglet « Analyse » (29/29) ; après cet ajout, la liste, la saisie et la validation ont été revérifiées par un parcours complet. Critères 30 à 35 : vérifiés dans l'interface après l'ajout de l'analyse et sa reprise UX/UI. 111 tests automatiques, build et lint sans erreur.

| # | Critère | Test automatique | Constaté dans l'interface |
|---|---|---|---|
| 1 | Aucun total du système côté caissier | Règle de lint + build : le code du caissier ne contient ni ventes ni écarts | Seuls la date et le « 0 » de la consigne s'affichent ; le code du titulaire n'est pas chargé |
| 2 | 50 000 saisis pour 52 000 attendus → −2 000 (manque) | `domain/ecarts.test.ts` | Détail : « Espèces 52 000 / 50 000 / −2 000 manque » ; historique : −2 000 FCFA |
| 3 | −2 000 / +2 000 → total 0, avec écart, total des écarts 4 000 | `domain/ecarts.test.ts`, `titulaire/historique.test.ts` | 27/11 : badge Mixte, total des écarts 4 000 FCFA, ligne Total du détail à 0 |
| 4 | Montants égaux aux ventes → aucun écart | `domain/ecarts.test.ts` | Pas de badge, « Aucun écart » |
| 5 | Vide, négatif, décimal, non numérique bloqués ; 0 accepté | `caissier/saisie.test.ts`, `domain/montant.test.ts` | 4 messages sous les champs, envoi bloqué ; « 0 » et « 50 000 » acceptés |
| 6 | Déjà soumise → ni modification ni nouvelle clôture | `storage/closuresStore.test.ts` | « La clôture du jour a déjà été envoyée. », aucun champ de saisie |
| 7 | Validation → « validée », date affichée, plus modifiable | `storage/closuresStore.test.ts`, `titulaire/historique.test.ts` | « Validée le 30/11/2026 à 15:46 » ; après rechargement : statut Validée, plus de bouton |
| 8 | « À valider » + « avec écart » | `titulaire/historique.test.ts` | Seulement des journées à valider avec un badge |
| 9 | Moyen de paiement = Wave | `titulaire/historique.test.ts` | 11 journées, toutes avec un écart Wave |
| 10 | Tri par total des écarts | `titulaire/historique.test.ts` | Ordre décroissant (15 100, 10 000, 10 000…) |
| 11 | Filtre sans résultat → message et bouton | `titulaire/historique.test.ts` | « Aucune journée ne correspond à ces filtres. » + « Réinitialiser les filtres » |
| 12 | Écart de 25 FCFA signalé | `domain/ecarts.test.ts` | 18/11 : −25 FCFA en espèces → badge Manque |
| 13 | Journée mixte dans « manque » et « excédent » | `titulaire/historique.test.ts` | 27/11 présent avec les deux filtres |
| 14 | « Manque » + « Wave » exclut un excédent Wave | `titulaire/historique.test.ts` | 23/11 (espèces −5 000, Wave +3 000) absent |
| 15 | Wave OU Orange Money | `titulaire/historique.test.ts` | 24 journées, certaines avec un écart seulement sur Wave, d'autres seulement sur Orange Money |
| 16 | 7 jours : aujourd'hui et J−6 inclus, J−7 exclu | `titulaire/historique.test.ts` | 30/11 et 24/11 présents, 23/11 absent |
| 17 | Vue d'ensemble : 2 avec écart, manques −2 500 | `titulaire/historique.test.ts` | Du 26 au 27/11 : « 2 avec écart · manques −2 500 FCFA » |
| 18 | Arrivée : 7 jours, clôtures à valider en tête | `titulaire/historique.test.ts` | 4 « À valider » puis « Validée », par date décroissante |
| 19 | Clôture à valider hors période signalée | `titulaire/historique.test.ts` | Avertissement ; « Les afficher » fait apparaître le 11/11 |
| 20 | Journée sans écart → « – » partout | — (affichage uniquement) | Type, total et 4 moyens de paiement : « – » |
| 21 | Clôture soumise non modifiable par le caissier | `storage/closuresStore.test.ts` (pas de seconde soumission, même après modification) | Après envoi : aucun bouton ni champ côté caissier |
| 22 | Modification avec motif → écarts recalculés, badge, historique | `storage/closuresStore.test.ts`, `titulaire/historique.test.ts` | 26/11 : plus d'écart, badge « Modifiée », « Espèces : 466 775 → 467 275 », motif et heure |
| 23 | Sans motif ou sans changement → bloqué | `storage/closuresStore.test.ts` | « Indiquez le motif… » ; « Aucun montant n'a changé. » |
| 24 | Modifier une clôture validée la rouvre | `storage/closuresStore.test.ts`, `titulaire/historique.test.ts` | 24/11 repasse « À valider », « Rouverte et modifiée par le titulaire » |
| 25 | Filtre « Ajustements = montants modifiés » | `titulaire/historique.test.ts` | 26/11, 24/11 et 19/11 (modifiée dans la démo), toutes avec le badge |
| 26 | Correction « + 2 000 espèces » : origine intacte, écart corrigé, badge | `titulaire/historique.test.ts`, `titulaire/correctionsStore.test.ts` | 25/11 : encaissé 450 000 inchangé, colonne Correction +2 000, « corrigé (origine −2 000) », badge « Corrigée » |
| 27 | Correction sur une journée validée → reste validée | `titulaire/historique.test.ts` | 20/11 : toujours « Validée le … », pas de bouton de validation |
| 28 | Correction sans montant, nulle ou sans motif → bloquée | `titulaire/correctionsStore.test.ts` | « Saisissez le montant… », « Le montant doit être supérieur à 0. », « Indiquez le motif… » |
| 29 | Écart corrigé utilisé partout + ligne dans l'historique | `titulaire/historique.test.ts` | 25/11 : type et total « – », espèces « corrigé » ; avec écart 14 → 13, manques −22 575 → −20 575 ; événement daté avec motif |
| 30 | Onglet « Analyse » : 4 indicateurs, 4 graphiques, mêmes filtres | `titulaire/analyse.test.ts` | 30 derniers jours : encaissé 18 965 610 FCFA, écart net −2 700, 42 % de journées sans écart, écart moyen 1 769 ; filtre sans résultat → même message que la liste |
| 31 | Variation vs période précédente, flèche = sens, couleur = jugement | `titulaire/analyse.test.ts` (période précédente) | « ▲ +9 % » en rouge pour l'écart moyen, « ▼ −3 % par journée » neutre pour l'encaissé ; aucune comparaison en « Année » (pas de données 2025) |
| 32 | Tableau « Voir les données » et infobulle au clavier | — (affichage) | 24 lignes dans le tableau ; flèche gauche → « ven. 27/11/2026 −2 000 manques +2 000 excédents » |
| 33 | Graphiques sur l'écart corrigé | `titulaire/analyse.test.ts` | Période « Année » : « Écarts corrigés pour 1 journée » dans le sous-titre ; le 31/10 apparaît « (corrigé) » sans écart dans le tableau des données |
| 34 | « À retenir » : plus gros manque avec lien | `titulaire/analyse.test.ts` (constats) | 30 derniers jours : « Plus gros manque : −10 000 FCFA le 20/11, surtout en Wave » ; « Ouvrir la journée » ouvre le 20/11 |
| 35 | Clic sur une journée → détail ; clic sur un moyen → liste filtrée | — (interaction) | Clic sur la colonne du 20/11 et Entrée au clavier ouvrent le détail ; clic sur « Wave » → onglet Liste, filtre « Wave », 5 journées |

## Affichage sur téléphone

Vérifié en largeur 390 px (émulation mobile de Chromium) :

- la page ne défile pas horizontalement ;
- la page d'accueil tient sans défilement horizontal ;
- les filtres sont repliés derrière « Filtres » (avec le nombre de filtres actifs) et passent l'un sous l'autre une fois ouverts ;
- le tableau de l'historique affiche sans défilement la date, le statut, le type et le total des écarts ; les moyens de paiement s'atteignent en faisant glisser le tableau ;
- le panneau de détail occupe tout l'écran sans être coupé ;
- l'info-bulle s'ouvre au toucher ;
- dans le formulaire du caissier, les lettres ne peuvent pas être tapées.

## Non vérifié

- Vrais téléphones (Safari iOS, Chrome Android), notamment le clavier numérique.
- Lecteurs d'écran, au-delà des libellés accessibles mis en place.
- Composants React par des tests automatiques : ils ne sont vérifiés que dans le navigateur, pour éviter d'ajouter des dépendances de test d'interface.
- Clôture terminée après minuit : la date est fixée à l'ouverture de l'écran, ce n'est pas testé.
