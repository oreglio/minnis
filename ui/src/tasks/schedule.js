import { language, longDayNames } from '../i18n/language.js';
import { addDays, addMonths, mondayOf, parseDate } from '../lib/dates.js';
import { activePlaces } from '../notebooks/places.js';
import { shortDate, shortDay, weekLabel } from '../state/date-labels.js';
import { state } from '../state/store.js';
import { removeItems } from './remove.js';

// Sans date : la tâche attend dans son projet ou sa liste ; si elle n’en a pas, dans la première liste
// Reports : h garde [date quittée, jour où elle l'a été, nouvelle date]. Le week-end ne compte pas, sauf s'il était choisi.
// Jours ouvrés depuis un lundi de référence. Par calcul, pas jour par jour : la liste des tâches le demande des milliers de fois
const workdaysUntil = date => {
  const days = Date.parse(date) / 864e5 + 3;
  return Math.floor(days / 7) * 5 + Math.min(days % 7, 5);
};
export const workdaysBetween = (a, b) => (a >= b ? 0 : workdaysUntil(b) - workdaysUntil(a) || 1);
export const weeksBetween = (a, b) =>
  Math.max(0, Math.round((parseDate(mondayOf(b)) - parseDate(mondayOf(a))) / 6048e5));
export const delayOf = (q, d) => (!q ? 0 : q[0] == 'W' ? weeksBetween(q.slice(1), d) : workdaysBetween(q, d));
export const rawWhen = i => i.due || (i.w ? 'W' + i.w : '');
export const postponements = i =>
  i.h ||
  (i.first && i.due && i.first < i.due
    ? [[i.first, i.first < state.today ? i.first : state.today, i.due]]
    : []);
export const postponedCount = i =>
  i.k != 't'
    ? 0
    : postponements(i).reduce((n, [q, d, t]) => {
        const w = q[0] == 'W',
          k = t && (t[0] == 'W' ? t.slice(1) : t);
        return (
          n +
          delayOf(q, d) +
          (k &&
          (w ? mondayOf(k) > (q.slice(1) > mondayOf(d) ? q.slice(1) : mondayOf(d)) : k > (q > d ? q : d))
            ? 1
            : 0)
        );
      }, 0) + delayOf(rawWhen(i), i.done || state.today);
export const recordPostponement = (i, to) => {
  const q = rawWhen(i),
    d = i.done || state.today;
  if (i.k != 't') return;
  if (!i.h && postponements(i).length) i.h = postponements(i);
  if (!q || q == to) return;
  const w = q[0] == 'W',
    k = to && (to[0] == 'W' ? to.slice(1) : to);
  if (!delayOf(q, d) && !(k && (w ? mondayOf(k) > q.slice(1) : k > q))) return;
  const h = [...postponements(i)],
    p = h[h.length - 1];
  if (p && p[1] == q && p[2] == q && !w && delayOf(p[0], q) + delayOf(q, d) == delayOf(p[0], d))
    h[h.length - 1] = [p[0], d, to || ''];
  else h.push([q, d, to || '']);
  i.h = h.slice(-80);
};
export const postponedLabel = i =>
  '↻ ' + shortDay(i.first) + (postponedCount(i) > 2 ? `, ${postponedCount(i)} fois` : '');
export const taskHistory = i => {
  const n = postponedCount(i),
    p =
      [
        i.c && 'créée ' + shortDate(i.c),
        i.done
          ? ''
          : !whenOf(i)
            ? 'sans date'
            : i.first && i.first != i.c
              ? i.w
                ? 'prévue en ' + weekLabel(i.first)
                : 'prévue ' + shortDate(i.first)
              : '',
        n ? `reportée ${n} fois` : '',
        i.done && 'cochée ' + shortDate(i.done),
      ]
        .filter(Boolean)
        .join(', ') || 'sans jour précis';
  return p[0].toUpperCase() + p.slice(1);
};
export const homeList = i => i.place || activePlaces('B')[0];
export const unschedule = i => {
  i.mt = Date.now();
  recordPostponement(i, '');
  i.place = homeList(i);
  i.due = null;
  delete i.w;
};
// Un seul « quand » : un jour (due), une semaine sans jour (w = son lundi), ou rien. En texte : '2026-12-30', 'W2026-12-28' ou ''.
// Semaine passée et pas fait : la tâche est dans la semaine en cours, sans rien recopier. Faite : elle reste où elle était ce jour-là.
export const weekOf = i => {
  if (!i.w) return '';
  const b = mondayOf(i.done || state.today);
  return i.w < b ? b : i.w;
};
export const isWeekLate = i =>
  !!i.w && !i.done && weekOf(i) == mondayOf(state.today) && mondayOf(i.first || i.w) < weekOf(i);
export const whenOf = i => i.due || (i.w ? 'W' + weekOf(i) : '');
export const whenLabel = q =>
  !q
    ? 'Sans date'
    : q[0] != 'W'
      ? shortDate(q)
      : q.slice(1) == mondayOf(state.today)
        ? 'Cette semaine'
        : 'Semaine ' + weekLabel(q.slice(1));
// mt : quand la date ou la liste a changé pour la dernière fois, pour départager la tablette et le téléphone
export const schedule = (i, q) => {
  if (!q) return unschedule(i);
  i.mt = Date.now();
  recordPostponement(i, q);
  if (q[0] == 'W') {
    const m = q.slice(1);
    if (i.k != 't') return schedule(i, m < state.today ? state.today : m);
    i.due = null;
    i.w = m;
    i.first ??= m;
    return;
  }
  if (i.k == 't' && i.w >= mondayOf(state.today) && i.first >= i.w) i.first = q;
  else i.first ??= q;
  delete i.w;
  i.due = q;
};
export const newDates = (k, q) => {
  const i = {
    k,
  };
  if (q) schedule(i, q);
  return {
    due: null,
    first: null,
    c: state.today,
    ...i,
  };
};
// Mettre dans une liste du backlog = plus planifié. Un projet, lui, garde le « quand ».
export const moveToPlace = (i, k) => {
  i.mt = Date.now();
  i.place = k || null;
  if (k?.[0] == 'B' && i.k == 't' && !i.done) (recordPostponement(i, ''), (i.due = null), delete i.w);
};
// Répétition {k, a} : a = date de départ, qui fixe le jour. La suivante naît quand on coche ; nx garde son numéro, pour pouvoir décocher.
export const repeatLabel = ({ k, a }) => {
  if (language == 'en') {
    const j = longDayNames[parseDate(a).getDay()],
      n = parseDate(a).getDate();
    return {
      d: 'Every day',
      wd: 'Monday to Friday',
      w: 'Every ' + j,
      w2: `Every other ${j}`,
      m: `Monthly, on day ${n}`,
    }[k];
  }
  const j = longDayNames[parseDate(a).getDay()].toLowerCase(),
    n = parseDate(a).getDate();
  return {
    d: 'Tous les jours',
    wd: 'Du lundi au vendredi',
    w: 'Chaque ' + j,
    w2: `Un ${j} sur deux`,
    m: `Le ${n > 1 ? n : '1er'} du mois`,
  }[k];
};
export const nextOccurrence = ({ k, a }, after) => {
  if (k == 'd') return addDays(after, 1);
  if (k == 'wd') {
    let d = addDays(after, 1);
    while (parseDate(d).getDay() % 6 == 0) d = addDays(d, 1);
    return d;
  }
  if (k == 'm') {
    let n = Math.max(
      0,
      (parseDate(after).getFullYear() - parseDate(a).getFullYear()) * 12 +
        parseDate(after).getMonth() -
        parseDate(a).getMonth(),
    );
    while (addMonths(a, n) <= after) n++;
    return addMonths(a, n);
  }
  const p = k == 'w' ? 7 : 14;
  return addDays(
    a,
    Math.max(0, Math.floor(Math.round((parseDate(after) - parseDate(a)) / 864e5) / p) + 1) * p,
  );
};
// La suivante d’une tâche répétée ne se retire que si personne n’y a touché : réécrite, déplacée ou annotée, elle reste
const isUntouchedCopy = (x, i, n) =>
  !n.done &&
  !n.pri &&
  !n.w &&
  !n.h?.length &&
  !n.links?.length &&
  n.due == n.first &&
  !(x.zones['i' + n.id] || []).length &&
  ['k', 'e', 'src', 'place', 'rep'].every(f => JSON.stringify(n[f]) == JSON.stringify(i[f]));
export const setDone = (x, i, on) => {
  if (on) {
    if (i.done) return;
    i.done = state.today;
    if (i.rep && i.k == 't' && !i.nx) {
      const id = ++state.n,
        due = nextOccurrence(i.rep, i.due > state.today ? i.due : state.today),
        c = {
          ...i,
          id,
          due,
          first: due,
          c: state.today,
        };
      for (const k of ['h', 'w', 'done', 'pri', 'links', 'nx', 'o', 'pend']) delete c[k];
      x.items.push(c);
      i.nx = id;
      const o = x.ocr?.['x' + i.id];
      if (o) x.ocr['x' + id] = o;
    }
    return;
  }
  i.done = null;
  if (!i.nx) return;
  const n = x.items.find(y => y.id == i.nx);
  if (n && isUntouchedCopy(x, i, n)) removeItems(x, [n.id]);
  else if (n) i.rep = null;
  i.nx = null;
};
export const weekChoices = () => {
  const m = mondayOf(state.today);
  return [
    ['Cette semaine', 'W' + m],
    ['Semaine prochaine', 'W' + addDays(m, 7)],
  ];
};
export const whenChoices = k => {
  const n = state.today;
  return [
    ['Aujourd’hui', n],
    ['Demain', addDays(n, 1)],
    [shortDay(addDays(n, 2)), addDays(n, 2)],
    [shortDay(addDays(n, 3)), addDays(n, 3)],
    ...(k == 't' ? weekChoices() : []),
    ['Sans date', ''],
  ];
};
