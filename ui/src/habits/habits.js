import { addDays, parseDate } from '../lib/dates.js';
import { remote } from '../platform/env.js';
import { shortDay } from '../state/date-labels.js';
import { state } from '../state/store.js';

// Toutes les notes du carnet : réunions, fiches, projets, bilans, extraits, décisions
// Habitudes dans leur propre onglet en bas : un choix de chaque appareil. La tablette le garde dans S.hbt, le web dans son navigateur.
export const hasHabitTab = () => !!state.hbv && !!(remote ? remote.htab() : state.hbt);
// Habitudes : un carnet les garde dans hab, chacune avec ses jours (days, 0 = dimanche), son début, sa fin, et la liste des jours cochés (log).
// Rien n'est copié ni reporté : un jour passé sans la faire reste une case vide.
// Pauses : h.off = [[premier jour, dernier jour]], le dernier vide tant qu’elle dure.
// Aucun jour n’y est attendu : la série reprend où elle en était, et les chiffres n’en souffrent pas.
export const isPausedOn = (h, d) => !!h.off?.some(([a, b]) => d >= a && (!b || d <= b));
export const pausedSince = h => h.off?.find(([, b]) => !b)?.[0] || '';
// Une habitude déjà faite aujourd’hui garde sa journée : la pause commence demain
export const togglePause = h => {
  const T = state.today,
    since = pausedSince(h),
    closed = (h.off || []).filter(([, b]) => b);
  if (!since) return [...closed, [h.log[T] ? addDays(T, 1) : T, null]];
  return since < T ? [...closed, [since, addDays(T, -1)]] : closed;
};
export const isHabitDay = (h, d) =>
  d >= h.from && (!h.to || d <= h.to) && h.days.includes(parseDate(d).getDay()) && !isPausedOn(h, d);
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
// Encore en pause à la fin de la période montrée : elle passe tout en bas. Avant sa pause, elle garde sa place.
export const isPausedBy = (h, end) => !!pausedSince(h) && pausedSince(h) <= end;
// Dans la grille, une habitude pas finie reste visible même sans jour prévu sur la période : sinon elle disparaît dès qu'on règle « lundi » un mardi.
export const habitsForGrid = (a, b) => {
  const l = new Set(habitsBetween(a, b).map(h => h.id));
  return Object.values(state.hab || {})
    .filter(h => l.has(h.id) || (b >= state.today && (!h.to || h.to >= a)) || isPausedOn(h, a))
    .sort((x, y) => isPausedBy(x, b) - isPausedBy(y, b) || x.id.slice(1) - y.id.slice(1));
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
// Ce qu’on montre d’une habitude : série en cours, plus longue série, 30 derniers jours, total.
// Aujourd’hui ne compte pas contre elle tant qu’il n’est pas coché ; une habitude terminée n’a plus de série en cours.
export const habitStats = h => {
  const T = state.today,
    done = Object.keys(h.log).filter(d => d <= T),
    last = h.log[T] ? T : addDays(T, -1),
    end = h.to && h.to < last ? h.to : last,
    since = d => (h.from > d ? h.from : d);
  let best = 0,
    n = 0;
  for (let d = since(addDays(T, -4000)); d <= end; d = addDays(d, 1))
    if (isHabitDay(h, d)) best = Math.max(best, (n = h.log[d] ? n + 1 : 0));
  return {
    now: h.to && h.to < T ? 0 : habitStreak(h),
    best,
    month: habitTotals(h, since(addDays(T, -29)), end),
    total: done.length,
  };
};
// Mois montrés sur sa page : trois à la suite, sans remonter avant son premier jour
export const nextMonth = (d, n = 1) => {
  for (d = d.slice(0, 8) + '01'; n > 0; n--) d = addDays(d, 32).slice(0, 8) + '01';
  for (; n < 0; n++) d = addDays(d, -1).slice(0, 8) + '01';
  return d;
};
export const habitMonths = (h, asked, count = 3) => {
  const first = nextMonth(
      Object.keys(h.log).reduce((a, d) => (d < a ? d : a), h.from < state.today ? h.from : state.today),
      0,
    ),
    latest = nextMonth(state.today, 1 - count),
    start = [asked || latest, first].sort()[1];
  return {
    months: Array.from({ length: count }, (_, k) => nextMonth(start, k)),
    before: start > first ? nextMonth(start, -1) : '',
    after: start < latest ? nextMonth(start) : '',
  };
};
// Sur sa page, la fenêtre de réglage ne se rouvre pas : tout y est déjà
export const habitPanel = id => (state.view[0] == 'habit' ? null : { t: 'hab', id });
export const habitsOfDay = d => (state.hbv && d <= state.today ? habitsBetween(d) : []);
// Habitudes d’aujourd’hui : les faites suivent le même masquage que les tâches
export const visibleHabits = d =>
  d == state.today && state.hdn ? habitsOfDay(d).filter(h => !h.log[d]) : habitsOfDay(d);
