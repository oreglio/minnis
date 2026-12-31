import { inkOf, isSameInk, signatureOf } from '../ink/strokes.js';
import { notebookData, state } from '../state/store.js';

// Everything that is read the same way: tasks, meetings, habits, names of lists, projects and notebooks.

// Tasks and habits are read the same way. A habit has a text identifier ("h12"), which is also its reading
// key; it is replaced, never changed in place
// A meeting ("m12") keeps the key it has always been read under: its own is the one of its notes
export const readingKey = i => (typeof i.id != 'string' ? 'x' + i.id : i.id[0] == 'm' ? 't' + i.id : i.id);
export const readableLines = x => [
  ...(x?.items || []),
  ...(x?.meets || []),
  ...Object.values(x?.hab || {}),
  ...Object.keys(x?.names || {}).map(k => placeAsReadable(x, k)),
];
export const findReadable = id =>
  state.items.find(x => x.id == id) ||
  state.meets.find(x => x.id == id) ||
  state.hab?.[id] ||
  (state.names[String(id).slice(1)] && id[0] == 'n'
    ? placeAsReadable(state, id.slice(1))
    : notebookAsReadable(String(id)[0] == 'k' && state.books.find(b => b.id == id.slice(1))));
// The name of a list or project has no identifier of its own: "nP01" is its reading key
export const placeAsReadable = (x, k) => ({
  ...x.names[k],
  id: 'n' + k,
});
// The name of a notebook is in S.books: "kc1". Its reading is kept with the content of that notebook, open or
// not
export const notebookAsReadable = b =>
  b
    ? {
        ...b.n,
        id: 'k' + b.id,
        bk: b.id,
      }
    : undefined;
export const updateReadable = (x, i, o) => {
  if (typeof i.id != 'string' || i.id[0] == 'm') {
    Object.assign(i, o);
    if (o.av === null) delete i.av;
    return;
  }
  if (i.bk) {
    const b = state.books.find(b => b.id == i.bk);
    b.n = {
      ...b.n,
      ...o,
    };
    if (o.av === null) delete b.n.av;
    return;
  }
  if (i.id[0] == 'n') {
    const k = i.id.slice(1),
      v = {
        ...x.names[k],
        ...o,
      };
    if (o.av === null) delete v.av;
    x.names = {
      ...x.names,
      [k]: v,
    };
    return;
  }
  const h = {
    ...x.hab[i.id],
    ...o,
  };
  if (o.av === null) delete h.av;
  x.hab = {
    ...x.hab,
    [i.id]: h,
  };
};
export const readingOf = i => {
  const l = inkOf(i),
    r = (i.bk ? notebookData(i.bk) : state)?.ocr?.[readingKey(i)],
    s = signatureOf(l);
  return !s || isSameInk(r?.sig, s)
    ? (
        l
          .filter(e => e.t)
          .map(e => e.t)
          .join(' ') +
        ' ' +
        (s ? r.t : '')
      ).trim()
    : null;
};
