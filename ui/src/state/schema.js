import { LANGUAGES, deviceLanguage } from '../i18n/languages.js';
import { currentDate } from '../platform/env.js';

export const DEMO_PROJECTS = {
  P01: 'Refonte du site',
  P02: 'Budget 2027',
  P03: 'Recrutement',
  P04: 'Séminaire',
};
export const DEMO_LISTS = {
  B01: 'Travail',
  B02: 'Équipe',
  B03: 'Idées',
  B04: 'En attente',
};
export const typedInk = t => [
  {
    t,
    x: 0,
    y: 15,
    s: 17,
  },
];
export const createDemoState = () => ({
  today: '2026-12-28',
  n: 100,
  tool: 'pen',
  bg: 'grid',
  rh: 22,
  side: 'R',
  view: ['day', '2026-12-28'],
  back: [],
  items: [
    {
      id: 1,
      k: 't',
      due: '2026-12-23',
      first: '2026-12-23',
      place: 'P01',
      e: typedInk('Relancer l’hébergeur'),
    },
    {
      id: 2,
      k: 't',
      due: '2026-12-24',
      first: '2026-12-24',
      place: 'P02',
      src: {
        z: 'm1',
        ids: [11],
      },
    },
    {
      id: 3,
      k: 't',
      due: '2026-12-28',
      first: '2026-12-28',
      place: null,
      pri: true,
      e: typedInk('Préparer l’ordre du jour de jeudi'),
    },
    {
      id: 4,
      k: 't',
      due: '2026-12-28',
      first: '2026-12-28',
      place: 'B02',
      e: typedInk('Appeler l’imprimeur'),
    },
    {
      id: 5,
      k: 'd',
      due: '2026-12-28',
      first: '2026-12-22',
      place: 'P02',
      src: {
        z: 'm1',
        ids: [12],
      },
    },
    {
      id: 6,
      k: 'n',
      due: '2026-12-28',
      first: '2026-12-28',
      place: null,
      e: typedInk('Rendre le badge à l’accueil'),
    },
    {
      id: 7,
      k: 't',
      due: '2026-12-22',
      first: '2026-12-22',
      done: '2026-12-22',
      place: 'P02',
      e: typedInk('Réunir les factures'),
    },
    {
      id: 8,
      k: 't',
      due: null,
      place: 'B01',
      e: typedInk('Trier les vieux dossiers'),
    },
    {
      id: 9,
      k: 't',
      due: null,
      place: 'B01',
      e: typedInk('Changer de forfait mobile'),
    },
    {
      id: 10,
      k: 't',
      due: null,
      place: 'B03',
      e: typedInk('Atelier photo en interne'),
    },
    ...[
      [30, 'Comparer trois assurances', 'B02'],
      [31, 'Ranger le dossier partagé', 'B02'],
      [32, 'Tester la recherche du site', 'P01'],
      [33, 'Écrire la page contact', 'P01'],
      [34, 'Revoir les abonnements', 'P02'],
      [35, 'Appeler deux anciens candidats', 'P03'],
      [36, 'Réserver la salle', 'P04'],
      [37, 'Choisir le traiteur', 'P04'],
      [38, 'Podcast à écouter', 'B03'],
      [39, 'Réponse du comptable', 'B04'],
    ].map(([id, t, place]) => ({
      id,
      k: 't',
      due: null,
      place,
      e: typedInk(t),
    })),
    {
      id: 40,
      k: 't',
      due: '2027-01-05',
      first: '2027-01-05',
      place: 'P02',
      e: typedInk('Valider le budget final'),
    },
    {
      id: 20,
      k: 't',
      due: '2026-12-30',
      first: '2026-12-30',
      place: 'P03',
      e: typedInk('Rédiger l’annonce'),
    },
  ],
  meets: [
    {
      id: 'm1',
      d: '2026-12-22',
      h: '14:00',
      place: 'P02',
      e: typedInk('Point budget'),
    },
    {
      id: 'm2',
      d: '2026-12-28',
      h: '10:00',
      place: 'P01',
      e: typedInk('Comité site'),
    },
    {
      id: 'm3',
      d: '2026-12-28',
      h: '14:00',
      place: 'P03',
      e: typedInk('Entretien Lina'),
    },
  ],
  zones: {
    i2: [
      {
        i: 50,
        t: 'Demander une remise de 10 %',
        x: 14,
        y: 30,
        s: 19,
      },
      {
        i: 51,
        t: 'Livraison avant le 15',
        x: 14,
        y: 64,
        s: 19,
      },
    ],
    m1: [
      {
        i: 10,
        t: 'Dépenses en baisse sur l’année',
        x: 32,
        y: 34,
        s: 20,
      },
      {
        i: 11,
        t: 'Envoyer le devis à Camille',
        x: 32,
        y: 78,
        s: 20,
      },
      {
        i: 12,
        t: 'On gèle les embauches jusqu’en mars',
        x: 32,
        y: 122,
        s: 20,
      },
    ],
    m2: [
      {
        i: 13,
        t: 'Lancement visé le 1er février',
        x: 32,
        y: 34,
        s: 20,
      },
      {
        i: 14,
        t: 'Paul dessine la page d’accueil',
        x: 32,
        y: 78,
        s: 20,
      },
      {
        i: 15,
        t: 'Vérifier les textes juridiques',
        x: 32,
        y: 122,
        s: 20,
      },
      {
        i: 16,
        t: 'On garde deux langues, pas plus',
        x: 32,
        y: 166,
        s: 20,
      },
    ],
  },
});
// In the Android app, window.Folio gives the database and the fast ink. In a browser, this file is still the
// demo.
export const STROKES_PER_CHUNK = 100;
export const NOTEBOOK_FIELDS = ['items', 'meets', 'zones', 'zt', 'names', 'ocr', 'ln', 'zp', 'ord', 'hab'];
export const createEmptyState = () => ({
  today: currentDate(),
  n: 100,
  tool: 'pen',
  bg: 'grid',
  rh: 22,
  side: 'R',
  view: ['home', ''],
  back: [],
  items: [],
  meets: [],
  zones: {},
  names: {
    B01: {
      t: 'À trier',
    },
  },
  books: [
    {
      id: 'c1',
      n: {
        t: 'Work 2026',
      },
    },
    {
      id: 'c2',
      n: {
        t: 'Perso',
      },
    },
  ],
  book: 'c1',
  shelf: {
    c2: {
      items: [],
      meets: [],
      zones: {},
      zt: {},
      names: {
        B01: {
          t: 'À trier',
        },
      },
    },
  },
});

// The very first start: in the language of the device, or else English. Its names are then the person's:
// changing the language later does not touch them
export const createFirstState = tag => {
  const state = createEmptyState(),
    [work, home] = state.books;
  state.lang = deviceLanguage(tag);
  work.n.t = 'Work ' + state.today.slice(0, 4);
  if (state.lang != 'fr') {
    const [notebook, listName] = LANGUAGES[state.lang].first;
    home.n.t = notebook;
    for (const { names } of [state, ...Object.values(state.shelf)]) names.B01.t = listName;
  }
  return state;
};
