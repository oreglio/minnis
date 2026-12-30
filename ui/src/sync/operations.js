import { setHabitDay } from '../habits/habits.js';
import { applyCase, boundsOf, inkFont, inkScale, measureContext } from '../ink/strokes.js';
import { PAGE_HEIGHT } from '../ink/zones.js';
import { addDays, mondayOf, parseDate, toIso } from '../lib/dates.js';
import { PAGE_WIDTH, remote } from '../platform/env.js';
import { typedInk } from '../state/schema.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { newDates, rawWhen, schedule, setDone } from '../tasks/schedule.js';

// Demande venue du téléphone ou de l’ordinateur : cocher ou ajouter. S.ops retient celles déjà faites, pour ne jamais en refaire une.
// pend : sur le web seulement, en attendant que la tablette l’ait faite.
// Une demande vaut 30 jours, et son numéro est gardé plus longtemps : la rejouer ne fait rien. Sans date : pages web d’avant la 0.8.1, encore admises quelques jours.
export const OPERATION_LIFETIME = 30 * 864e5;
export const isOperationDone = id => (state.ops || []).some(x => x.slice(0, 32) == id);
// Texte tapé sur le web, posé dans une page de notes : coupé à la largeur, calé sur les lignes, sous ce qui s'y trouve déjà
export const addTypedNote = (x, k, t) => {
  const s = 17,
    x0 = k[0] == 'i' ? 14 : 32,
    wd = PAGE_WIDTH - x0 - 12,
    big = q => {
      measureContext.font = '500 ' + s * 4 * inkScale + 'px ' + inkFont + ',Caveat';
      return measureContext.measureText(applyCase(q)).width / 4 > wd;
    },
    l = [];
  for (const p of t.replace(/\r/g, '').split('\n')) {
    let c = '';
    for (let w of p.trim().split(/\s+/)) {
      if (c && big(c + ' ' + w)) {
        l.push(c);
        c = '';
      }
      while (big(w)) {
        let n = 1;
        while (n < w.length && !big(w.slice(0, n + 1))) n++;
        l.push(w.slice(0, n));
        w = w.slice(n);
      }
      c = c ? c + ' ' + w : w;
    }
    l.push(c);
  }
  const z = x.zones[k] || [],
    b = z.length ? boundsOf(z) : null;
  let y = Math.ceil(((b ? b[1] + b[3] : 0) + 4) / 22) * 22 + 16;
  const o = [];
  for (const c of l) {
    if (y % PAGE_HEIGHT < s || y % PAGE_HEIGHT > PAGE_HEIGHT - 8)
      y = Math.ceil(y / PAGE_HEIGHT) * PAGE_HEIGHT + s + 4;
    if (c)
      o.push({
        i: ++state.n,
        t: c,
        x: x0,
        y,
        s,
      });
    y += 22;
  }
  x.zones[k] = [...z, ...o];
  (x.zt ??= {})[k] = state.today;
};
// Déplacée depuis le web : o.w = [quand, liste] vus là-bas. Si la tablette l'a changée plus tard, ou cochée, c'est elle qui a raison.
export const applyMove = (x, o, at, day, pend) => {
  const i = x.items.find(i => (o.o ? i.o == o.o : i.id === o.i));
  if (
    !i ||
    i.done ||
    (i.mt > at && !(Array.isArray(o.w) && o.w[0] === rawWhen(i) && o.w[1] === (i.place || '')))
  )
    return;
  const L = Object.keys(x.names)
      .filter(k => !x.names[k].arch)
      .sort(),
    w = typeof o.q == 'string' && o.q[0] == 'W',
    q = o.q === '' ? '' : day(w ? o.q.slice(1) : o.q) ? (w ? 'W' + mondayOf(o.q.slice(1)) : o.q) : null;
  if (o.p === '' || L.includes(o.p)) i.place = o.p || null;
  if (!(q ?? rawWhen(i))) i.place ??= L.find(k => k[0] == 'B') || null;
  if (q != null && q != rawWhen(i)) schedule(i, q);
  i.mt = Math.min(at, Date.now());
  if (pend) i.pend ??= 1;
};
export const appliedOperations = [];
// Rend 'done', 'duplicate', 'refused', ou 'waiting' : seule celle-ci sera redemandée
export const applyOperation = (o, pend) => {
  if (typeof o.id != 'string') return 'refused';
  if (isOperationDone(o.id)) return 'duplicate';
  const T0 = Date.now(),
    at = typeof o.at == 'number' ? o.at : 0;
  if (at < T0 - OPERATION_LIFETIME || at > T0 + 2 * 864e5) return 'refused';
  const day = s =>
      typeof s == 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(parseDate(s)) && toIso(parseDate(s)) == s,
    x = state.books.some(b => b.id === o.b) && notebookData(o.b);
  // Elle vise une ligne ajoutée sur le web que la tablette n’a pas encore reçue
  if (x && o.o && !isOperationDone(o.o) && !x.items.some(i => i.o == o.o)) return 'waiting';
  if (x && o.a == 'chk') {
    const i = x.items.find(i => (o.o ? i.o == o.o : i.id === o.i));
    if (i && !!i.done != !!o.on) {
      setDone(x, i, !!o.on);
      if (o.on && day(o.d) && o.d <= state.today) i.done = o.d;
      if (pend) {
        i.pend = 1;
        const n = i.nx && x.items.find(y => y.id == i.nx);
        if (n && o.on) n.pend = 2;
      }
    }
  } else if (x && o.a == 'add' && ['t', 'd', 'n'].includes(o.k) && typeof o.t == 'string' && o.t.trim()) {
    const L = Object.keys(x.names)
        .filter(k => !x.names[k].arch)
        .sort(),
      place = L.includes(o.p) ? o.p : null,
      w = typeof o.q == 'string' && o.q[0] == 'W',
      q = day(w ? o.q.slice(1) : o.q) ? o.q : o.k == 't' ? '' : state.today,
      i = {
        id: ++state.n,
        ...newDates(o.k, q),
        place: place || (q ? null : L.find(k => k[0] == 'B') || null),
        e: [
          {
            t: o.t.trim().slice(0, 80),
            x: 0,
            y: 15,
            s: 17,
          },
        ],
        o: o.id,
      };
    if (pend) i.pend = 1;
    x.items.push(i);
  } else if (x && o.a == 'note' && typeof o.t == 'string' && o.t.trim()) {
    const i = o.m == null && x.items.find(i => (o.o ? i.o == o.o : i.id === o.i)),
      m = o.m != null && x.meets.find(m => m.id === o.m);
    if (i || m) {
      addTypedNote(x, i ? 'i' + i.id : m.id, o.t.trim().slice(0, 1000));
      if (pend) (i || m).pend ??= 1;
    } else if (!pend) {
      // La ligne n’existe plus ici : la note n’est pas perdue pour autant
      (state.inbox ??= []).push({
        id: ++state.n,
        e: typedInk(o.t.trim().slice(0, 1000).replace(/\s+/g, ' ')),
        d: state.today,
        b: o.b,
      });
      session.eraseNotice = { t: 'Note du téléphone gardée dans À ranger' };
    }
  } else if (x && o.a == 'move') applyMove(x, o, at, day, pend);
  else if (x && o.a == 'pri') {
    const i = x.items.find(i => (o.o ? i.o == o.o : i.id === o.i));
    /* pt : le dernier choix gagne, tablette ou téléphone */ if (i && i.k == 't' && !i.done && !(i.pt > at)) {
      i.pri = o.on ? 1 : null;
      i.pt = at;
      if (pend) i.pend = 1;
    }
  } else if (
    x &&
    o.a == 'hab' &&
    typeof o.h == 'string' &&
    x.hab &&
    Object.hasOwn(x.hab, o.h) &&
    day(o.d) &&
    o.d <= addDays(state.today, 1)
  )
    setHabitDay(x, o.h, o.d, !!o.on);
  else if (o.a == 'book' && typeof o.t == 'string' && o.t.trim() && state.books.length < 60) {
    const id = 'c' + ++state.n;
    state.shelf[id] = {
      items: [],
      meets: [],
      zones: {},
      zt: {},
      names: {
        B01: {
          t: 'À trier',
        },
      },
      ocr: {},
    };
    state.books.push({
      id,
      n: {
        t: o.t.trim().slice(0, 40),
      },
      ...(pend
        ? {
            pend: 1,
          }
        : {}),
    });
  }
  state.ops = [
    // Les 500 dernières restent quoi qu’il arrive : une horloge qui saute ne doit pas les faire oublier
    ...(state.ops || []).filter(
      (x, n, l) => n >= l.length - 500 || !x[33] || +x.slice(33) > T0 - OPERATION_LIFETIME - 3 * 864e5,
    ),
    o.id + '@' + at,
  ];
  return 'done';
};
export const applyPendingOperations = () => {
  remote.settle((state.ops || []).map(x => x.slice(0, 32)));
  for (const o of remote.queue) applyOperation(o, 1);
};
