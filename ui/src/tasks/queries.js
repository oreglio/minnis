import { inkOf, renderInk, resolveInk } from '../ink/strokes.js';
import { strokesOnPage } from '../ink/zones.js';
import { addDays, mondayOf } from '../lib/dates.js';
import { placeNameIn } from '../notebooks/names.js';
import { weekLabel } from '../state/date-labels.js';
import { currentNotebook, notebookData, state } from '../state/store.js';
import { weekOf } from './schedule.js';
import { goTo } from '../ui/components.js';

export const isArchivedAway = i => !i.done && i.place && state.names[i.place]?.arch;
export const hasNotes = i => (state.zones['i' + i.id] || []).length || i.links?.length;
export const openPlaceTasks = () => state.items.filter(i => i.k == 't' && !isArchivedAway(i));
export const orderKey = () =>
  ({
    bl: 'pl|',
    proj: 'pl|',
    week: 'w|',
    day: 'd|',
    list: 'd|',
  })[state.view[0]]
    ? {
        bl: 'pl|',
        proj: 'pl|',
        week: 'w|',
        day: 'd|',
        list: 'd|',
      }[state.view[0]] + state.view[1]
    : '';
export const dateSortKey = i => i.due || (i.w ? addDays(weekOf(i), 6) + 'z' : '9');
export const sortTasks = (l, k = orderKey()) => {
  const q = state.ord?.[k] || [],
    p = i => {
      const x = q.indexOf(i.id);
      return x < 0 ? 1e6 : x;
    };
  return [...l].sort((a, b) => p(a) - p(b) || dateSortKey(a).localeCompare(dateSortKey(b)) || a.id - b.id);
};
// Une tâche faite se voit au jour où elle l'a été, et nulle part ailleurs. Seule exception : cochée en avance aujourd'hui, elle reste sous les yeux à sa date, pour pouvoir la décocher.
export const tasksOfDay = d =>
  sortTasks(
    openPlaceTasks().filter(i =>
      d < state.today
        ? i.done == d
        : i.done
          ? i.done == d || (i.done == state.today && i.due == d)
          : d == state.today
            ? i.due && i.due <= d
            : i.due == d,
    ),
  );
export const notesOfDay = d =>
  sortTasks(
    state.items.filter(
      i =>
        i.k != 't' &&
        !isArchivedAway(i) &&
        (i.done ? i.done == d || i.due == d : d == state.today ? i.due && i.due <= d : i.due == d),
    ),
  );
// Tout voir : toutes les tâches du jour sur deux colonnes, sans quitter la page. Fiche et retour y ramènent ; toute autre page le ferme
// S.hdn : tâches faites masquées, à l’accueil, aujourd’hui et dans Tâches. Sur le web, chaque appareil garde son choix (RO.fit). L’étiquette à côté du titre reste tant que c’est le cas
export const isVisible = i =>
  !state.hdn || !i.done || (state.view[0] != 'all' && state.view[1] != state.today);
export const isShownInLists = i => !i.done || i.done >= mondayOf(state.today);
export const recentNotes = () => {
  const ok = [currentNotebook()],
    seen = new Set(),
    out = [],
    put = (b, k, n) => {
      const x = notebookData(b.id),
        e = x.zones[k] || [];
      if (k == 'cfg' || seen.has(b.id + k) || !e.length) return;
      const g = strokesOnPage(e, n);
      const pg = g.length ? n : 1,
        m = x.meets.find(m => m.id == k),
        i = k[0] == 'i' && x.items.find(i => 'i' + i.id == k);
      if (!m && !i && !x.names[k] && !k.startsWith('rev')) return;
      seen.add(b.id + k);
      out.push({
        b,
        k,
        pg,
        e: g.length ? g : e,
        t: m
          ? renderInk(
              {
                e: m.e,
              },
              11,
            )
          : i
            ? renderInk(resolveInk(x, i), 11)
            : k.startsWith('rev')
              ? 'Bilan ' + weekLabel(k.slice(3))
              : k + ' ' + placeNameIn(x, k),
      });
    };
  for (const q of state.rec || []) {
    const b = ok.find(b => b.id == q.b);
    if (b) put(b, q.k, q.p);
  }
  const old = ok
    .flatMap(b => {
      const x = notebookData(b.id);
      return Object.keys(x.zones).map(k => [b, k, x.zt?.[k] || x.meets.find(m => m.id == k)?.d || '']);
    })
    .sort((a, b) => b[2].localeCompare(a[2]));
  for (const [b, k] of old) {
    if (out.length > 2) break;
    put(b, k, 1);
  }
  return out.slice(0, 3);
};
// Priorités, puis reportées, puis le reste. Cocher ne change pas l’ordre.
// Accueil : seulement le carnet ouvert. Les autres se voient, avec leur compte du jour, dans le menu des carnets.
export const inboxHere = () => (state.inbox || []).filter(e => e.b == state.book);
export const notebookCount = b => {
  const x = notebookData(b.id),
    n = x.items.filter(
      i => i.k == 't' && !i.done && i.due && i.due <= state.today && !x.names[i.place]?.arch,
    ).length;
  return n ? n + ' aujourd’hui' : 'rien aujourd’hui';
};
export const todayEverywhere = () => {
  const d = state.today,
    l = [currentNotebook()].flatMap(b => {
      const x = notebookData(b.id),
        g = i => i.place && x.names[i.place]?.arch;
      return [
        ...x.meets
          .filter(m => m.d == d)
          .map(m => ({
            b,
            x,
            m,
            o: '0' + (m.h || 'z'),
          })),
        ...x.items
          .filter(
            i => i.k == 't' && !g(i) && (i.done ? (i.done == d && !i.w) || i.due == d : i.due && i.due <= d),
          )
          .map(i => ({
            b,
            x,
            i,
            o: (i.pri ? '1' : i.due < d ? '2' : '3') + i.due,
          })),
      ];
    });
  return l.sort((a, b) => a.o.localeCompare(b.o));
};
export const tasksOfWeek = m => sortTasks(openPlaceTasks().filter(i => weekOf(i) == m));
export const lateTasks = () =>
  sortTasks(openPlaceTasks().filter(i => !i.done && i.due && i.due < state.today));
export const allNotes = () => {
  const L = [];
  for (const k in state.zones) {
    const e = state.zones[k];
    if (!e.length || k == 'cfg') continue;
    const m = state.meets.find(x => x.id == k),
      i = k[0] == 'i' && state.items.find(x => 'i' + x.id == k),
      d = state.zt?.[k] || m?.d || '';
    if (m)
      L.push({
        f: 'm',
        t: 'Réunion',
        o: m,
        e,
        d: m.d,
        p: m.place,
        a: goTo('meet', k),
      });
    else if (i)
      L.push({
        f: 't',
        t: i.k == 't' ? 'Tâche' : 'Fiche',
        o: i,
        e,
        d,
        p: i.place,
        a: goTo('item', i.id),
      });
    else if (state.names[k])
      L.push({
        f: 'p',
        t: k[0] == 'P' ? 'Projet' : 'Liste',
        o: state.names[k],
        e,
        d,
        p: k,
        a: goTo(k[0] == 'P' ? 'proj' : 'bl', k),
      });
    else if (k.startsWith('rev'))
      L.push({
        f: 'r',
        t: 'Bilan ' + weekLabel(k.slice(3)),
        e,
        d: k.slice(3),
        a: goTo('rev', k.slice(3)),
      });
  }
  for (const i of state.items)
    for (const l of i.links || [])
      L.push({
        f: 't',
        t: 'Extrait',
        o: i,
        e: inkOf(l),
        d: sourceMeeting(l)?.d || '',
        p: i.place,
        a: goTo('item', i.id),
      });
  for (const i of state.items)
    if (i.k != 't')
      L.push({
        f: 'd',
        t: i.k == 'd' ? 'Décision' : 'Note',
        e: inkOf(i),
        d: i.first || '',
        p: i.place,
        a: goTo('item', i.id),
      });
  return L;
};

export const sourceMeeting = i =>
  i.src
    ? state.meets.find(m => m.id == i.src.z)
    : i.from && {
        ...i.from,
        far: 1,
      };
