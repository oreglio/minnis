import { isRealDate } from '../lib/dates.js';

// Une sauvegarde restaurée remplace tout : avant de l’accepter, vérifier que chaque écran saura la lire.
// Rend le premier défaut trouvé, ou ''. Un champ inconnu ou absent n’est pas un défaut : les anciennes versions en ont moins.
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
// Vide sous toutes ses formes : pas de date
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
  for (const id of books)
    if (!records.some(([k]) => k == id + '/x/names')) return 'listes absentes du carnet ' + id;
  return '';
};
