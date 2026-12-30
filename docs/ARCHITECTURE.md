# Architecture

L'app tient en trois morceaux :

| Dossier | Rôle |
|---|---|
| `ui/` | La page : tous les écrans et toute la logique. JavaScript sans dépendance à l'exécution. |
| `app/` | L'app Android (Kotlin) : base SQLite, encre rapide, agenda, lecture de l'écriture, synchro. |
| `web/` | La même page dans un navigateur ou sur un téléphone, et le petit serveur qui relaie des données chiffrées. |

`ui/build.mjs` assemble la page en un seul fichier, `app/src/main/assets/index.html`. Il est généré, donc absent de git : on ne le modifie jamais à la main. Gradle l'assemble avant chaque construction.

## Trois façons d'ouvrir la même page

`platform/env.js` regarde ce qui l'entoure :

- **`native`** (`window.Folio`) : l'app Android. Les données viennent de SQLite, le stylet passe par l'encre rapide.
- **`remote`** (`window.FolioRO`) : le web. La page n'écrit rien elle-même, elle envoie des demandes que la tablette exécute.
- **ni l'un ni l'autre** : la démo, gardée dans le navigateur.

## Le trajet d'un appui

1. Un bouton porte `data-a="action|argument|argument"`.
2. `input/clicks.js` appelle `actions[action](...arguments)`.
3. L'action modifie `state` (enregistré) ou `session` (oublié à la fermeture).
4. `render()` redessine la page et enregistre ce qui a changé.

Il n'y a pas de mise à jour partielle : on redessine tout, sauf pendant qu'un trait est en cours. C'est simple, et un écran à encre électronique se rafraîchit de toute façon en une fois.

## Où ranger quoi, dans `ui/src/`

| Dossier | Contenu | Dépend de |
|---|---|---|
| `lib/` | Dates, texte, géométrie : des calculs, sans données de l'app | rien |
| `i18n/` | Langue et traductions | `lib` |
| `state/` | Données, enregistrement, annulation, état de séance | `lib`, `i18n`, `platform/env.js` |
| `tasks/`, `habits/`, `meetings/`, `notebooks/`, `focus/`, `reading/`, `sync/`, `settings/` | Un sujet par dossier : ses règles et ses morceaux d'affichage | les couches du dessus |
| `ink/`, `input/` | Tracés et zones ; stylet, gomme, lasso, gestes | |
| `ui/` | Boutons, fenêtres, rendu | |
| `pages/` | Une fonction par écran, qui renvoie du HTML | |
| `actions/` | Une fonction par bouton | |

`main.js` est le seul fichier qui agit en se chargeant. Tous les autres ne font que déclarer.

### Règles vérifiées par `test/architecture.test.js`

- Aucun cercle entre fichiers.
- `lib`, `i18n` et `state` ne connaissent pas les couches au-dessus d'eux.
- Hors de `actions/`, on déclenche une action par `actions/registry.js`, jamais en important son fichier.
- Un fichier fait 460 lignes au plus (sauf les traductions).

`ui/refresh.js` et `actions/registry.js` sont vides au départ et remplis par `main.js`. Ils permettent à une règle de demander un rendu ou une action sans dépendre des pages.

## Ajouter une chose

- **Un écran** : une fonction dans `pages/`, déclarée dans `pages/index.js`, ouverte par `go|nom|`.
- **Un bouton** : une fonction dans le fichier de `actions/` du même sujet, puis `renderPill('Texte', 'nom|argument')`.
- **Une fenêtre** : une fonction dans `ui/popups/`, déclarée dans `ui/popup.js`, ouverte par `session.popup = { t: 'nom' }`.
- **Un texte** : écrit en français dans le code, traduit dans `i18n/en.js`.
- **Un réglage enregistré** : sa valeur par défaut dans `fillMissingFields`, pour que les anciennes sauvegardes s'ouvrent encore.

## Essais

| Quoi | Commande |
|---|---|
| Règles, format et logique, en moins d'une seconde pour les essais | `cd ui && npm run check` |
| Tous les écrans, dans un vrai navigateur | `tests/tout.sh <python avec playwright>` |
| Kotlin | `./gradlew testDebugUnitTest` |
| L'app sur un **émulateur**, jamais sur une vraie tablette | `tests/tablette.py`, `tablette2.py` à `tablette6.py` |

Une règle de calcul s'essaie dans `ui/test/`. Un geste ou un écran s'essaie dans `tests/`. Deux de ces essais parlent directement à la logique, par `ui/test/page.js`.

## Minnis et Folio

L'app s'appelait Folio jusqu'à la 0.30. Minnis (`app.minnis`) s'installe à côté : données, synchro et mises à jour séparées.

- Le format des sauvegardes n'a pas changé (`"app":"folio"`) : elles passent d'une app à l'autre. `tests/tablette7.py` exporte chaque type de donnée depuis la 0.30, l'importe dans Minnis et compare tout. **Un nouveau champ de carnet fait échouer cet essai tant qu'il n'y est pas ajouté.**
- Une sauvegarde contient les notes et les réglages de la page. Elle ne contient pas ce qui appartient à l'appareil : liaison de synchro, autorisation de l'agenda, modèle de lecture, choix de l'encre rapide.
- Le serveur a un canal de mise à jour par app : `/api/maj/` pour Folio, `/api/minnis/` pour Minnis.
- Restent au nom de Folio, sans effet visible : le paquet Kotlin `app.folio.carnet`, le pont `window.Folio`, les stockages du navigateur.
