import { isRealDate } from '../lib/dates.js';
import { STROKES_PER_CHUNK } from './schema.js';

// A restored backup replaces everything: before accepting it, check that every screen can read it.
// Returns the first fault found, or ''. An unknown or missing field is not a fault: older versions have
// fewer.
const isNumber = v => typeof v == 'number' && Number.isFinite(v);
const isObject = v => !!v && typeof v == 'object' && !Array.isArray(v);
const isInk = l =>
  l == null ||
  (Array.isArray(l) &&
    l.every(s =>
      typeof s?.t == 'string'
        ? isNumber(s.x) && isNumber(s.y) && isNumber(s.s)
        : Array.isArray(s?.p) && s.p.length >= 2 && s.p.length % 2 == 0 && s.p.every(isNumber),
    ));
const isSource = s => s == null || (typeof s.z == 'string' && Array.isArray(s.ids));
// Empty in all its forms: no date
const isDay = d => !d || isRealDate(d);
const isNamed = o => isObject(o) && isInk(o.e) && (o.t == null || typeof o.t == 'string');

const checks = {
  i: v =>
    isNumber(v?.id) &&
    ['t', 'd', 'n'].includes(v.k) &&
    [v.due, v.w, v.first, v.done].every(isDay) &&
    isInk(v.e) &&
    isSource(v.src) &&
    (v.links == null || (Array.isArray(v.links) && v.links.every(l => isInk(l?.e) && isSource(l?.src)))),
  m: v => /^m\d+$/.test(v?.id) && isRealDate(v.d) && isInk(v.e) && isSource(v.src),
  z: v => Array.isArray(v) && isInk(v),
  x: (v, field) =>
    isObject(v) &&
    (field != 'names' || Object.values(v).every(isNamed)) &&
    (field != 'hab' ||
      Object.values(v).every(
        h =>
          isInk(h?.e) &&
          isRealDate(h.from) &&
          isDay(h.to) &&
          Array.isArray(h.days) &&
          isObject(h.log) &&
          (h.off == null ||
            (Array.isArray(h.off) && h.off.every(p => Array.isArray(p) && isRealDate(p[0]) && isDay(p[1])))),
      )),
};

// The ink of a page is cut into chunks of 100 strokes, numbered from 0. With one missing, the page would look
// right, and the first save would erase what follows. Returns the page at fault, or ''.
const findBrokenPage = (records, books) => {
  const pages = new Map();
  for (const [key, value] of records) {
    const [book, type, zone, n] = key.split('/');
    if (type != 'z' || !books.has(book)) continue;
    const page = book + '/z/' + zone;
    if (!pages.has(page)) pages.set(page, []);
    pages.get(page).push([n, value.length]);
  }
  for (const [page, chunks] of pages) {
    chunks.sort((a, b) => a[0] - b[0]);
    if (
      chunks.some(([n, size], i) => n !== String(i) || (i < chunks.length - 1 && size != STROKES_PER_CHUNK))
    )
      return page;
  }
  return '';
};

export const findDamage = records => {
  const meta = records.find(([k]) => k == 'meta')?.[1],
    books = new Set();
  if (!isObject(meta) || !Array.isArray(meta.books) || !meta.books.length) return 'liste des carnets absente';
  for (const b of meta.books) {
    if (typeof b?.id != 'string' || !isNamed(b.n)) return 'carnet sans nom';
    books.add(b.id);
  }
  if (!books.has(meta.book)) return 'carnet ouvert introuvable';
  if (!isNumber(meta.n) || !isRealDate(meta.today) || !Array.isArray(meta.view)) return 'réglages incomplets';
  if (
    meta.inbox != null &&
    !(Array.isArray(meta.inbox) && meta.inbox.every(e => isNumber(e?.id) && isInk(e.e) && isRealDate(e.d)))
  )
    return 'notes à ranger abîmées';
  for (const [key, value] of records) {
    const [book, type, field] = key.split('/');
    if (type && books.has(book) && !checks[type]?.(value, field)) return 'élément abîmé (' + key + ')';
  }
  const page = findBrokenPage(records, books);
  if (page) return 'page incomplète (' + page + ')';
  for (const id of books)
    if (!records.some(([k]) => k == id + '/x/names')) return 'listes absentes du carnet ' + id;
  return '';
};
