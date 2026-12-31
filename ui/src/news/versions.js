// What is new, latest first. The "What's new" page and CHANGELOG.md come from here
// (npm run changelog). The first one must be the version in app/build.gradle.kts.
export const versions = [
  {
    v: '0.46.1',
    fr: [
      'Un trait écrit juste après un « Pas enregistré » n’efface plus le précédent en cas d’arrêt brutal',
      'Cette semaine, sur Aujourd’hui : « de plus » montre bien la suite de cette liste',
      'Sur le web : changer la date garde le projet, même si Projets est masqué',
      'Sur le web : deux onglets sans réseau gardent chacun leurs ajouts, et Dissocier les ferme tous',
      'Une sauvegarde où il manque de l’encre est refusée, au lieu d’en perdre',
    ],
    en: [
      'A stroke written right after “Not saved” no longer erases the one before if the app stops suddenly',
      'This week, on Today: “more” now shows the rest of that list',
      'On the web: changing the date keeps the project, even when Projects is hidden',
      'On the web: two tabs without a network each keep what you add, and Unlink closes them all',
      'A backup with missing ink is refused, instead of losing some',
    ],
  },
  {
    v: '0.46',
    fr: [
      'Réglages, Mes pages : choisis ce que montrent Accueil et Aujourd’hui, dans quel ordre, et la page d’ouverture',
      'Réglages, Police : règle la taille du texte de l’app et des tâches, de 8 à 16 points',
      'Aa partout : noms de projets, de listes et de carnets, lignes réécrites, titres de réunion',
      'Viwoods Android 16 : l’encre rapide n’est plus lancée quand le système la réserve à ses applis',
    ],
    en: [
      'Settings, My pages: choose what Home and Today show, in which order, and the page Minnis opens on',
      'Settings, Font: set the text size of the app and of tasks, from 8 to 16 points',
      'Aa everywhere: names of projects, lists and notebooks, lines you rewrite, meeting titles',
      'Viwoods Android 16: fast ink is no longer started when the system keeps it for its own apps',
    ],
  },
  {
    v: '0.45',
    fr: [
      'Titre de semaine : Aa montre le texte tout de suite, dans la fenêtre',
      'Une lecture d’écriture qui échoue est relancée toute seule',
    ],
    en: [
      'Week title: Aa shows the text at once, in its window',
      'A handwriting reading that fails is tried again by itself',
    ],
  },
  {
    v: '0.44',
    fr: [
      'Réglages, Sections : masque les projets, les habitudes ou les carnets si tu ne t’en sers pas',
      'Six langues de plus : allemand, espagnol, italien, portugais, néerlandais et tchèque',
      'Aa peut lire ton écriture dans la langue choisie',
      'Sans serveur de synchro, les mises à jour viennent de GitHub, quand tu le demandes',
    ],
    en: [
      'Settings, Sections: hide projects, habits or notebooks if you do not use them',
      'Six more languages: German, Spanish, Italian, Portuguese, Dutch and Czech',
      'Aa can read your handwriting in the language you choose',
      'Without a sync server, updates come from GitHub, when you ask',
    ],
  },
  {
    v: '0.43',
    fr: [
      'Un titre pour les semaines qui comptent : touche le crayon dans SEMAINES, ou Titre sur la semaine',
      'Aa dans la fenêtre du titre le passe en texte',
      'La liste des semaines n’affiche plus une tâche au hasard',
      'Sur ordinateur aussi : Liste ou Année',
    ],
    en: [
      'A title for the weeks that matter: tap the pencil in WEEKS, or Title on the week',
      'Aa in the title window turns it to text',
      'The list of weeks no longer shows one task at random',
      'On a computer too: List or Year',
    ],
  },
  {
    v: '0.42',
    fr: [
      'Toucher SEMAINES ouvre toutes les semaines : en liste avec ce qu’il y a dedans, ou l’année entière',
      'Un carnet avec un début et une fin ne montre que ses semaines',
    ],
    en: [
      'Tap WEEKS to see every week: a list with what is in each one, or the whole year',
      'A notebook with a start and an end shows only its own weeks',
    ],
  },
  {
    v: '0.41',
    fr: ['Réglages : numéros de semaine ISO, ou 1er janvier en semaine 1'],
    en: ['Settings: ISO week numbers, or January 1 in week 1'],
  },
  {
    v: '0.40',
    fr: ['Au premier lancement, l’app prend la langue de la tablette'],
    en: ['On first start, the app uses the language of the tablet'],
  },
  {
    v: '0.39',
    fr: [
      'Tâches : toucher une ligne ouvre sa fiche, le rond la sélectionne',
      'Entourer marche dans toutes les notes, plus seulement dans les réunions',
    ],
    en: [
      'Tasks: tapping a line opens it, the circle selects it',
      'Circling works in all notes, no longer only in meetings',
    ],
  },
  {
    v: '0.38',
    fr: [
      'Créer une liste ou un projet depuis le téléphone ou l’ordinateur',
      'Heure d’une réunion : −5 et +5 pour ajuster',
    ],
    en: ['Create a list or a project from the phone or the computer', 'Meeting time: −5 and +5 to adjust'],
  },
  {
    v: '0.37',
    fr: ['Mettre une habitude en pause : elle passe en bas de la grille, sa série est gardée'],
    en: ['Pause a habit: it moves to the bottom of the grid and keeps its streak'],
  },
  {
    v: '0.36',
    fr: ['Les nouveautés de chaque version, depuis la fenêtre des mises à jour'],
    en: ['What changed in each version, from the updates window'],
  },
  {
    v: '0.35',
    fr: [
      'Une page par habitude : série, record, 30 derniers jours et historique',
      'Noms d’habitudes entiers au téléphone',
    ],
    en: ['A page for each habit: streak, record, last 30 days and history', 'Full habit names on the phone'],
  },
  { v: '0.34', fr: ['Semaine plus aérée'], en: ['A roomier week'] },
  {
    v: '0.33',
    fr: ['Note en Ultrafocus : la date et l’œil se choisissent, seul Garder enregistre'],
    en: ['Ultrafocus note: pick the date and the eye, only Keep saves it'],
  },
  {
    v: '0.32',
    fr: ['Ultrafocus : garder une note et la ranger d’un seul appui'],
    en: ['Ultrafocus: keep a note and file it with one tap'],
  },
  {
    v: '0.31',
    fr: [
      'L’app s’appelle Minnis',
      'Restauration plus sûre, avec retour en arrière',
      'Alerte quand le stockage est plein',
    ],
    en: ['The app is now called Minnis', 'Safer restore, with a way back', 'A warning when storage is full'],
  },
  {
    v: '0.30',
    fr: ['« Aa » sur les noms de carnets', 'Nouvelle icône'],
    en: ['“Aa” on notebook names', 'New icon'],
  },
  {
    v: '0.29',
    fr: ['La barre des semaines s’ouvre sur la semaine en cours'],
    en: ['The week bar opens on the current week'],
  },
  {
    v: '0.28',
    fr: ['Bandeau noir pour les tâches reportées', '« Aa » sur les noms de listes et de projets'],
    en: ['Black banner for overdue tasks', '“Aa” on list and project names'],
  },
  {
    v: '0.27',
    fr: ['Réécrire en « Aa » sans saut de page ni mots mélangés'],
    en: ['Rewriting with “Aa” no longer jumps or mixes up words'],
  },
  {
    v: '0.26',
    fr: ['Corrigé : un trait gommé réapparaissait en réécrivant'],
    en: ['Fixed: an erased stroke came back when rewriting'],
  },
  {
    v: '0.25',
    fr: ['« Aa » sur les habitudes', 'Habitudes faites masquées'],
    en: ['“Aa” on habits', 'Done habits can be hidden'],
  },
  {
    v: '0.24',
    fr: ['Tâches faites masquées à l’accueil et sur le web'],
    en: ['Done tasks hidden on the home page and on the web'],
  },
  {
    v: '0.23',
    fr: ['Une seule vue du jour, priorités encadrées'],
    en: ['A single day view, with priorities in a frame'],
  },
  { v: '0.22', fr: ['Tâches faites masquées dans Tâches'], en: ['Done tasks hidden in Tasks'] },
  { v: '0.21', fr: ['Masquer les tâches faites'], en: ['Hide done tasks'] },
  {
    v: '0.20',
    fr: ['« Tout voir » : toutes les tâches du jour sur place'],
    en: ['“See all”: every task of the day, in place'],
  },
  { v: '0.19', fr: ['« Ranger » et « Sans projet »'], en: ['“File” and “No project”'] },
  {
    v: '0.18',
    fr: ['Changer l’ordre dans Ultrafocus', 'Habitudes sous une seule ligne de jours'],
    en: ['Change the order in Ultrafocus', 'Habits under a single row of days'],
  },
  { v: '0.17', fr: ['Ultrafocus', 'Habitudes en perles'], en: ['Ultrafocus', 'Habits as beads'] },
  { v: '0.16', fr: ['Focus sur Aujourd’hui'], en: ['Focus on Today'] },
  {
    v: '0.15',
    fr: ['« Aa » : l’écriture passe seule en texte'],
    en: ['“Aa”: handwriting turns into text by itself'],
  },
  {
    v: '0.14',
    fr: ['Quatre polices de plus, et tout en majuscules'],
    en: ['Four more typefaces, and an all-caps option'],
  },
  { v: '0.13', fr: ['Priorité depuis le web'], en: ['Set a priority from the web'] },
  {
    v: '0.12',
    fr: ['Choix des polices, une pour l’app et une pour les tâches', 'Tâche manuscrite affichée en texte'],
    en: ['Choose typefaces, one for the app and one for tasks', 'Show a handwritten task as text'],
  },
  { v: '0.11', fr: ['Mises à jour depuis l’app'], en: ['Updates from within the app'] },
  {
    v: '0.10',
    fr: ['Habitudes', 'Réunions répétées', 'Date et liste d’une tâche depuis le web'],
    en: ['Habits', 'Repeating meetings', 'Change a task’s date and list from the web'],
  },
  {
    v: '0.9',
    fr: ['Synchro en direct', 'Historique des reports', 'Vue Réunions'],
    en: ['Live sync', 'History of postponed tasks', 'Meetings view'],
  },
  {
    v: '0.8',
    fr: ['Cocher et ajouter depuis le web', 'Un accueil par carnet'],
    en: ['Tick and add from the web', 'A home page for each notebook'],
  },
  {
    v: '0.7',
    fr: ['Carnets lisibles sur téléphone et ordinateur, chiffrés'],
    en: ['Read your notebooks on a phone or computer, encrypted'],
  },
  {
    v: '0.6',
    fr: ['Anglais ou français', 'Toutes les listes et tous les projets', 'Archives'],
    en: ['English or French', 'All lists and all projects', 'Archives'],
  },
  {
    v: '0.5',
    fr: ['Backlog', 'Priorités encadrées en haut du jour'],
    en: ['Backlog', 'Priorities in a frame at the top of the day'],
  },
  { v: '0.4', fr: ['Stylo gras et lasso'], en: ['Bold pen and lasso'] },
];
