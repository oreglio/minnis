# Format des données

Les noms de champs sont courts parce qu'ils sont enregistrés des milliers de fois. Les changer casserait les sauvegardes existantes : on les garde, et ils sont expliqués ici.

## Enregistrements

`state/store.js` découpe tout en couples clé → JSON, et n'écrit que ceux qui ont changé.

| Clé | Contenu |
|---|---|
| `meta` | Réglages, liste des carnets, carnet ouvert |
| `<carnet>/i/<id>` | Une tâche ou une décision |
| `<carnet>/m/<id>` | Une réunion |
| `<carnet>/z/<zone>/<n>` | Un bloc de 100 tracés d'une page |
| `<carnet>/x/<champ>` | Un autre champ du carnet |

En mémoire, le carnet ouvert est directement dans `state` ; les autres sont dans `state.shelf[id]`. `notebookData(id)` cache cette différence.

## Carnet

| Champ | Contenu |
|---|---|
| `items` | Tâches et décisions |
| `meets` | Réunions |
| `zones` | Encre des pages, par zone (`m1` : notes de la réunion `m1`) |
| `zt` | Dernier jour où chaque zone a été écrite |
| `names` | Noms des projets (`P01`…) et des listes (`B01`…) |
| `hab` | Habitudes |
| `ord` | Ordre choisi à la main |
| `ocr` | Texte lu dans l'écriture |
| `ln` | Lignes vides ajoutées ou retirées, par bloc |
| `zp` | Nombre de pages ouvertes, par zone |

## Ligne (`items`)

| Champ | Contenu |
|---|---|
| `id` | Numéro unique **dans son carnet** : un carnet dupliqué a les mêmes. Le compteur `meta.n` ne recule jamais, même après Annuler ou une restauration |
| `k` | Nature ; `t` : tâche, `d` : décision, `n` : note |
| `e` | Encre |
| `due` | Jour prévu, `AAAA-MM-JJ` |
| `w` | Semaine prévue sans jour précis : son lundi. Jamais en même temps que `due` |
| `first` | Première date prévue ; sert à compter les reports |
| `done` | Jour où la ligne a été cochée |
| `place` | Projet ou liste |
| `pri` | Prioritaire |
| `rep` | Répétition `{k, a}` : rythme et date de départ |
| `src` | Encre venue d'une page de notes : zone et tracés |
| `tx` | Texte lu `{s, t}` : `s` est l'empreinte de l'encre lue. Si l'encre change, le texte ne vaut plus |
| `tv` | 1 : afficher le texte plutôt que l'encre |
| `c` | Jour de création |
| `mt` | Dernier changement de date ou de liste, pour départager la tablette et le téléphone |

Une tâche en retard n'est **pas recopiée** : `due` reste sa date d'origine, et `tasksOfDay` la montre aujourd'hui.

## Tracé

`{ i, p }` : un numéro, et la liste des points `[x, y, x, y…]`. Un texte tapé est un tracé `{ i, t, x, y, s }`. Un tracé posé ne change jamais : on le remplace. L'annulation et l'enregistrement s'appuient là-dessus pour comparer sans tout relire.

## Brouillon (`draft`)

Un trait écrit sur une ligne vide devient une tâche 1,3 s plus tard. Entre les deux, il est déjà en base, dans `draft`, dès que le stylet se lève. La ligne et la disparition du brouillon s'écrivent dans la même transaction ; à l'ouverture, un brouillon restant devient une ligne. Il ne part jamais vers le serveur.

## Empreinte de l'encre

`signatureOf` décrit l'encre lue : nombre de points, premier et dernier de chaque tracé, puis `#` et une empreinte de tous les points. Les lectures d'avant la 0.31 n'ont pas la partie après `#` et restent valables (`isSameInk`).

## Demandes du web

Le web envoie `{ id, at, b, a, … }` : numéro, heure, carnet, action. La tablette les exécute dans `sync/operations.js` et garde les numéros faits dans `state.ops`, donc une demande reçue deux fois n'agit qu'une fois. Une demande qui vise une ligne pas encore reçue rend `'waiting'` : ni notée ni confirmée, le serveur la redonnera. Une demande de plus de 30 jours est refusée ; le téléphone rend alors son texte au lieu de le faire disparaître.
