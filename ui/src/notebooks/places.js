import { addDays, isRealDate, mondayOf } from '../lib/dates.js';
import { currentNotebook, state } from '../state/store.js';

export const allPlaces = c =>
  Object.keys(state.names)
    .filter(k => k[0] == c)
    .sort();
// Next free number: kind is B (list) or P (project)
export const nextPlaceCode = (names, kind) =>
  kind +
  String(
    Math.max(
      0,
      ...Object.keys(names)
        .filter(k => k[0] == kind)
        .map(k => +k.slice(1)),
    ) + 1,
  ).padStart(2, '0');
export const activePlaces = c => allPlaces(c).filter(k => !state.names[k].arch);
export const activeNotebooks = () => state.books.filter(b => !b.arch);
export const hasDates = b => isRealDate(b.from) && isRealDate(b.to) && b.from <= b.to;
export const notebookWeeks = () => {
  const b = currentNotebook(),
    w0 = mondayOf(state.today);
  if (!hasDates(b))
    return Array.from(
      {
        length: 53,
      },
      (_, i) => addDays(w0, (i - 12) * 7),
    );
  const l = [];
  for (let m = mondayOf(b.from); m <= b.to && l.length < 530; m = addDays(m, 7)) l.push(m);
  return l;
};
