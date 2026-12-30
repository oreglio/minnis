import { addDays } from '../lib/dates.js';
import { DEMO_STORAGE_KEY, native, remote } from '../platform/env.js';
import { DEMO_LISTS, DEMO_PROJECTS, NOTEBOOK_FIELDS, typedInk } from './schema.js';
import { session } from './session.js';

// Enregistrements : meta, puis carnet/i/tâche, carnet/m/réunion, carnet/z/zone/bloc de 100 tracés, carnet/x/champ
export const STROKES_PER_CHUNK = 100;
export const savedRecords = new Map();
export let saveError = '';
let onSave = () => {};
// Prévenu après chaque enregistrement, avec l’erreur s’il y en a une : l’alerte n’attend pas le prochain rendu
export const watchSaves = callback => {
  onSave = callback;
};
const reportSave = error => {
  saveError = error;
  onSave(error);
};
// Un trait posé sur une ligne vide n’est pas encore une tâche, mais il est déjà enregistré, dès que le stylet se lève.
// Coupée juste après, l’app le retrouve à l’ouverture. k : les traits déjà là avant une gomme, par leur rang.
const draftRecord = () =>
  Object.values(session.drafts).map(({ to, l, e, k }) => ({ to, l, e, k: k?.map(s => e.indexOf(s)) }));
export const saveDrafts = () => {
  if (!native) return;
  const drafts = draftRecord(),
    text = JSON.stringify(drafts);
  if (drafts.length ? savedRecords.get('draft') === text : !savedRecords.has('draft')) return;
  const error = native.save(
    JSON.stringify(drafts.length ? { put: [['draft', text]], del: [] } : { put: [], del: ['draft'] }),
  );
  // Un brouillon qui passe ne prouve pas que le reste est enregistré : seul save() retire l’alerte
  if (error) return reportSave(error);
  if (drafts.length) savedRecords.set('draft', text);
  else savedRecords.delete('draft');
};
export let recoveredDrafts = [];
// Une sauvegarde peut venir d’ailleurs : aucun texte chargé ne doit pouvoir devenir du code.
// Les textes écrits par la personne (t) restent entiers : ils sont échappés à l’affichage, partout.
export const UNSAFE_CHARS = /[<>"&]/g;
export const sanitize = v =>
  typeof v == 'string'
    ? v.replace(UNSAFE_CHARS, '')
    : Array.isArray(v)
      ? v.map(sanitize)
      : v && typeof v == 'object'
        ? Object.fromEntries(
            Object.entries(v).map(([k, x]) => [
              k.replace(UNSAFE_CHARS, ''),
              k == 't' && typeof x == 'string' ? x : sanitize(x),
            ]),
          )
        : v;
export const unpackRecords = l => {
  l = sanitize(l);
  const m = new Map(l),
    S = m.get('meta');
  recoveredDrafts = (m.get('draft') || []).map(d => ({ ...d, k: d.k?.map(n => d.e[n]) }));
  if (!S) return null;
  S.shelf = {};
  const all = {};
  for (const b of S.books)
    all[b.id] = {
      items: [],
      meets: [],
      zones: {},
    };
  const z = [];
  for (const [k, v] of l) {
    if (k == 'meta') continue;
    const [b, t, ...q] = k.split('/'),
      x = all[b];
    if (!x) continue;
    if (t == 'i') x.items.push(v);
    else if (t == 'm') x.meets.push(v);
    else if (t == 'x') x[q[0]] = v;
    else z.push([x, q[0], +q[1], v]);
  }
  for (const [x, k, , v] of z.sort((a, b) => a[2] - b[2])) x.zones[k] = (x.zones[k] || []).concat(v);
  for (const b in all) {
    all[b].items.sort((a, b) => a.id - b.id);
    all[b].meets.sort((a, b) => a.id.slice(1) - b.id.slice(1));
    if (b == S.book) Object.assign(S, all[b]);
    else S.shelf[b] = all[b];
  }
  const { shelf, ...M } = S;
  for (const f of NOTEBOOK_FIELDS) delete M[f];
  savedRecords.set('meta', JSON.stringify(M));
  for (const [k, v] of l)
    if (k != 'meta') {
      const type = k.split('/')[1];
      savedRecords.set(
        k,
        type == 'z' ? 1 : type == 'i' || type == 'm' ? signatureOfRow(v) : JSON.stringify(v),
      );
    }
  for (const b in all) for (const k in all[b].zones) savedRecords.set('=' + b + k, all[b].zones[k]);
  return S;
};
// Ce qui dit si une ligne a changé depuis le dernier enregistrement. Un tracé posé ne change jamais : le reconnaître
// suffit, sans relire ses points. Sinon chaque trait relirait toute l’encre de toutes les années.
const strokeMarks = new WeakMap();
let lastMark = 0;
const markOf = stroke => {
  if (!stroke?.p) return JSON.stringify(stroke);
  if (!strokeMarks.has(stroke)) strokeMarks.set(stroke, ++lastMark);
  return strokeMarks.get(stroke);
};
const signatureOfRow = row => {
  if (!Array.isArray(row.e)) return JSON.stringify(row);
  const { e, ...rest } = row;
  return JSON.stringify(rest) + '#' + e.map(markOf).join();
};
export const saveToDevice = () => {
  const put = [],
    seen = new Set(),
    next = [],
    rec = (k, sig, v) => {
      seen.add(k);
      if (savedRecords.get(k) !== sig) {
        put.push([k, JSON.stringify(v)]);
        next.push([k, sig]);
      }
    };
  const { shelf, ...m } = state,
    drafts = draftRecord();
  for (const f of NOTEBOOK_FIELDS) delete m[f];
  if (drafts.length) rec('draft', JSON.stringify(drafts), drafts);
  rec('meta', JSON.stringify(m), m);
  for (const b of state.books) {
    const x = notebookData(b.id);
    if (!x) continue;
    for (const i of x.items) rec(b.id + '/i/' + i.id, signatureOfRow(i), i);
    for (const i of x.meets) rec(b.id + '/m/' + i.id, signatureOfRow(i), i);
    for (const f of NOTEBOOK_FIELDS)
      if (!['items', 'meets', 'zones'].includes(f) && x[f]) rec(b.id + '/x/' + f, JSON.stringify(x[f]), x[f]);
    // Les tracés ne changent jamais une fois posés : comparer les références suffit, sans relire toute l’encre
    for (const k in x.zones) {
      const z = x.zones[k],
        o = savedRecords.get('=' + b.id + k);
      for (let c = 0; c * STROKES_PER_CHUNK < z.length; c++) {
        const key = b.id + '/z/' + k + '/' + c;
        seen.add(key);
        if (o === z) continue;
        let same = !!o;
        for (let j = c * STROKES_PER_CHUNK; same && j < c * STROKES_PER_CHUNK + STROKES_PER_CHUNK; j++)
          same = z[j] === o[j];
        if (!same)
          put.push([
            key,
            JSON.stringify(z.slice(c * STROKES_PER_CHUNK, c * STROKES_PER_CHUNK + STROKES_PER_CHUNK)),
          ]);
      }
      for (let c = 0; c * STROKES_PER_CHUNK < z.length; c++) next.push([b.id + '/z/' + k + '/' + c, 1]);
      next.push(['=' + b.id + k, z]);
    }
  }
  const del = [...savedRecords.keys()].filter(k => k[0] != '=' && !seen.has(k));
  if (!put.length && !del.length) return reportSave('');
  const e = native.save(
    JSON.stringify({
      put,
      del,
    }),
  );
  if (e) return reportSave(e);
  for (const [k, v] of next) savedRecords.set(k, v);
  for (const k of del) savedRecords.delete(k);
  for (const k of [...savedRecords.keys()]) if (k[0] == '=' && !isLiveZone(k)) savedRecords.delete(k);
  reportSave('');
};
export const isLiveZone = q =>
  state.books.some(b => {
    const x = notebookData(b.id);
    return x && q.startsWith('=' + b.id) && x.zones[q.slice(1 + b.id.length)];
  });
export let state;
// rangé dans un projet archivé : sort des listes, reste dans le projet
export const currentNotebook = () => state.books.find(b => b.id == state.book);
export const notebookData = id => (id == state.book ? state : state.shelf[id]);
export const save = () => {
  if (native) return saveToDevice();
  if (remote) return;
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {}
};
export const replaceState = next => {
  state = next;
};

export const fillMissingFields = () => {
  state.pw ??= 1.25;
  state.names ??= Object.fromEntries(
    Object.entries({
      ...DEMO_PROJECTS,
      ...DEMO_LISTS,
    }).map(([k, t]) => [
      k,
      {
        t,
      },
    ]),
  );
  // Un carnet = ses tâches, réunions, notes, projets et listes. Le carnet ouvert vit dans S, les autres dans S.shelf.
  if (!state.books) {
    state.books = [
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
    ];
    state.book = 'c1';
    const t = state.today;
    state.shelf = {
      c2: {
        meets: [],
        zones: {},
        zt: {},
        names: {
          B01: {
            t: 'Maison',
          },
          B02: {
            t: 'Un jour',
          },
          P01: {
            t: 'Déménagement',
          },
        },
        items: [
          [201, 'Appeler le dentiste', t, 'B01'],
          [202, 'Acheter le cadeau de Léa', addDays(t, -1), 'B01'],
          [203, 'Réserver le camion', null, 'P01'],
          [204, 'Trouver des cartons', null, 'P01'],
          [205, 'Apprendre le piano', null, 'B02'],
        ].map(([id, x, due, place]) => ({
          id,
          k: 't',
          due,
          first: due,
          place,
          e: typedInk(x),
        })),
      },
    };
    state.n = Math.max(state.n, 300);
  }
  for (const e of state.inbox || []) e.b ??= state.book;
  // Avant la 0.9, la suite d'une tâche répétée pouvait garder une semaine en plus de son jour
  for (const x of [state, ...Object.values(state.shelf || {})])
    for (const i of x.items || []) if (i.due && i.w) delete i.w;
};
