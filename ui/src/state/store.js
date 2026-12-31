import { addDays } from '../lib/dates.js';
import { DEMO_STORAGE_KEY, native, remote } from '../platform/env.js';
import { DEMO_LISTS, DEMO_PROJECTS, NOTEBOOK_FIELDS, STROKES_PER_CHUNK, typedInk } from './schema.js';
import { session } from './session.js';

// Records: meta, then notebook/i/task, notebook/m/meeting, notebook/z/zone/block of 100 strokes,
// notebook/x/field
export const savedRecords = new Map();
export let saveError = '';
let onSave = () => {};
// Told after each save, with the error if there is one: the alert does not wait for the next drawing
export const watchSaves = callback => {
  onSave = callback;
};
const reportSave = error => {
  saveError = error;
  onSave(error);
};
// A stroke on an empty line is not a task yet, but it is already saved, as soon as the pen lifts.
// If the app is cut right after, it finds it on opening. k: the strokes already there before erasing, by
// rank.
const draftRecord = () =>
  Object.values(session.drafts).map(({ to, l, e, k, pen }) => ({
    to,
    l,
    e,
    pen,
    k: k?.map(s => e.indexOf(s)),
  }));
export const saveDrafts = () => {
  if (!native || session.clearing) return;
  // The last save failed: strokes that became a task are only in memory, and still in the draft on disk. Writing a
  // new draft alone would erase them: everything goes in one save
  if (saveError) return saveToDevice();
  const drafts = draftRecord(),
    text = JSON.stringify(drafts);
  if (drafts.length ? savedRecords.get('draft') === text : !savedRecords.has('draft')) return;
  const error = native.save(
    JSON.stringify(drafts.length ? { put: [['draft', text]], del: [] } : { put: [], del: ['draft'] }),
  );
  // A draft that goes through does not prove the rest is saved: only save() removes the alert
  if (error) return reportSave(error);
  if (drafts.length) savedRecords.set('draft', text);
  else savedRecords.delete('draft');
};
export let recoveredDrafts = [];
// A backup may come from anywhere: no loaded text must be able to become code.
// Texts written by the person (t) stay whole: they are escaped on display, everywhere.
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
// Tells whether a line changed since the last save. A finished stroke never changes: recognising it
// is enough, without reading its points again. Otherwise each stroke would read all the ink of all the years.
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
    // Strokes never change once finished: comparing references is enough, without reading all the ink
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
// filed in an archived project: leaves the lists, stays in the project
export const currentNotebook = () => state.books.find(b => b.id == state.book);
export const notebookData = id => (id == state.book ? state : state.shelf[id]);
export const save = () => {
  if (session.clearing) return;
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
  // A notebook = its tasks, meetings, notes, projects and lists. The open one lives in S, the others in
  // S.shelf.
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
  // Before 0.9, the next one of a repeated task could keep a week on top of its day
  for (const x of [state, ...Object.values(state.shelf || {})])
    for (const i of x.items || []) if (i.due && i.w) delete i.w;
};
