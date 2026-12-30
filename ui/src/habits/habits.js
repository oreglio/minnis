import { addDays, parseDate } from '../lib/dates.js';
import { remote } from '../platform/env.js';
import { shortDay } from '../state/date-labels.js';
import { state } from '../state/store.js';

// Toutes les notes du carnet : réunions, fiches, projets, bilans, extraits, décisions
// Habitudes dans leur propre onglet en bas : un choix de chaque appareil. La tablette le garde dans S.hbt, le web dans son navigateur.
export const hasHabitTab = () => !!state.hbv && !!(remote ? remote.htab() : state.hbt);
// Habitudes : un carnet les garde dans hab, chacune avec ses jours (days, 0 = dimanche), son début, sa fin, et la liste des jours cochés (log).
// Rien n'est copié ni reporté : un jour passé sans la faire reste une case vide.
export const isHabitDay = (h, d) =>
  d >= h.from && (!h.to || d <= h.to) && h.days.includes(parseDate(d).getDay());
export const habitsBetween = (a, b = a) =>
  Object.values(state.hab || {})
    .filter(h => {
      for (let d = a; d <= b; d = addDays(d, 1)) if (isHabitDay(h, d) || h.log[d]) return true;
      return false;
    })
    .sort((x, y) => x.id.slice(1) - y.id.slice(1));
export const setHabitDay = (x, id, d, on) => {
  const h = x.hab[id],
    log = {
      ...h.log,
    };
  if (on) log[d] = 1;
  else delete log[d];
  x.hab = {
    ...x.hab,
    [id]: {
      ...h,
      log,
    },
  };
};
export const editHabit = (id, o) => {
  state.hab = {
    ...state.hab,
    [id]: {
      ...state.hab[id],
      ...o,
    },
  };
};
// Dans la grille, une habitude pas finie reste visible même sans jour prévu sur la période : sinon elle disparaît dès qu'on règle « lundi » un mardi.
export const habitsForGrid = (a, b) => {
  const l = new Set(habitsBetween(a, b).map(h => h.id));
  return Object.values(state.hab || {})
    .filter(h => l.has(h.id) || (b >= state.today && (!h.to || h.to >= a)))
    .sort((x, y) => x.id.slice(1) - y.id.slice(1));
};
export const nextHabitDay = h => {
  for (
    let d = h.from > state.today ? h.from : state.today, k = 0;
    k < 8 && (!h.to || d <= h.to);
    k++, d = addDays(d, 1)
  )
    if (isHabitDay(h, d)) return d;
  return '';
};
export const nextHabitLabel = h =>
  (d => (d ? `<i class="des">dès</i> <span>${shortDay(d)}</span>` : ''))(nextHabitDay(h));
export const habitStreak = h => {
  let n = 0,
    d = h.log[state.today] ? state.today : addDays(state.today, -1);
  for (let k = 0; d >= h.from && k < 4000; k++, d = addDays(d, -1))
    if (isHabitDay(h, d)) {
      if (!h.log[d]) break;
      n++;
    }
  return n;
};
export const habitTotals = (h, a, b) => {
  let n = 0,
    t = 0;
  for (let d = a; d <= b; d = addDays(d, 1)) {
    if (h.log[d]) n++;
    if (isHabitDay(h, d) || h.log[d]) t++;
  }
  return [n, t];
};
export const habitsOfDay = d => (state.hbv && d <= state.today ? habitsBetween(d) : []);
// Habitudes d’aujourd’hui : les faites suivent le même masquage que les tâches
export const visibleHabits = d =>
  d == state.today && state.hdn ? habitsOfDay(d).filter(h => !h.log[d]) : habitsOfDay(d);
