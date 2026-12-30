import { inkOf, isSameInk, signatureOf } from '../ink/strokes.js';
import { notebookData, state } from '../state/store.js';

// Tout ce qui se lit pareil : tâches, habitudes, noms de listes, de projets et de carnets.

// Tâches et habitudes se lisent pareil. Une habitude a un identifiant en texte (« h12 »), qui est aussi sa clé de lecture ; elle se remplace, sans être modifiée sur place
export const readingKey = i => (typeof i.id == 'string' ? i.id : 'x' + i.id);
export const readableLines = x => [
  ...(x?.items || []),
  ...Object.values(x?.hab || {}),
  ...Object.keys(x?.names || {}).map(k => placeAsReadable(x, k)),
];
export const findReadable = id =>
  state.items.find(x => x.id == id) ||
  state.hab?.[id] ||
  (state.names[String(id).slice(1)] && id[0] == 'n'
    ? placeAsReadable(state, id.slice(1))
    : notebookAsReadable(String(id)[0] == 'k' && state.books.find(b => b.id == id.slice(1))));
// Un nom de liste ou de projet n’a pas d’identifiant à lui : « nP01 », sa clé de lecture
export const placeAsReadable = (x, k) => ({
  ...x.names[k],
  id: 'n' + k,
});
// Un nom de carnet est dans S.books : « kc1 ». Sa lecture est gardée avec le contenu de ce carnet, ouvert ou non
export const notebookAsReadable = b =>
  b
    ? {
        ...b.n,
        id: 'k' + b.id,
        bk: b.id,
      }
    : undefined;
export const updateReadable = (x, i, o) => {
  if (typeof i.id != 'string') return Object.assign(i, o);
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
