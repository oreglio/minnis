import {
  habitStats,
  habitsOfDay,
  isHabitDay,
  isPausedBy,
  isPausedOn,
  pausedSince,
  visibleHabits,
} from './habits.js';
import { dayNames } from '../i18n/language.js';
import { renderInk } from '../ink/strokes.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { remote } from '../platform/env.js';
import { longDate, shortDate, shortDay } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { doneToggle } from '../tasks/rows.js';
import { goTo, renderPill } from '../ui/components.js';

// hsel : null hors sélection, sinon les habitudes choisies. Le bouton du nom couvre alors toute la ligne.
export const habitNameButton = h =>
  `<button class="hbn" data-a="${session.habitSelection ? 'hbk|' + h.id + `" role="checkbox" aria-checked="${session.habitSelection.has(h.id)}` : 'hbe|' + h.id + '" aria-label="Ouvrir l’habitude'}">${session.habitSelection ? '<i class="dot"></i>' : ''}`;
export const habitBox = on =>
  `<span class="bx ${state.hbf == 'c' ? 'n' : 't'} ${on ? 'on' : ''}">${on && state.hbf != 'c' ? '✓' : ''}</span>`;
export const dayLetter = d => dayNames[parseDate(d).getDay()][0].toUpperCase();
// num : dans le motif du mois, sans lettre. jn : la veille est faite aussi, le ruban les relie (jamais du dimanche au lundi)
export const habitCell = (h, d, num, fixed) => {
  const on = !!h.log[d],
    y = addDays(d, -1),
    jn = on && h.log[y] && parseDate(d).getDay() != 1 && (!num || y.slice(0, 7) == d.slice(0, 7)),
    c = `${num ? 'hbm' : 'hbc'} ${on ? 'on' : ''} ${jn ? 'jn' : ''} ${d == state.today ? 'now' : ''} ${state.hbf == 'c' ? 'hbq' : ''}`,
    x = num ? '' : '<b></b>';
  if (!on && !isHabitDay(h, d)) return `<i class="${c} hbx ${isPausedOn(h, d) ? 'hbz' : ''}">${x}</i>`;
  if (fixed && d <= state.today) return `<span class="${c}">${x}</span>`;
  return d > state.today
    ? `<span class="${c} hbf">${x}</span>`
    : `<button class="${c}" data-a="hck|${h.id}|${d}" role="checkbox" aria-checked="${on}" aria-label="${shortDay(d)}">${x}</button>`;
};
const pauseIcon =
  '<svg class="pzi" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6"/><path d="M7.8 6.8v6.4M12.2 6.8v6.4"/></svg>';
// Les sept jours d’une habitude. En pause, les jours restants deviennent une seule bande
export const habitWeek = (h, f) => {
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(f, i));
  if (!isPausedBy(h, days[6])) return days.map(d => habitCell(h, d)).join('');
  const since = pausedSince(h),
    n = days.filter(d => d >= since).length;
  return (
    days
      .slice(0, 7 - n)
      .map(d => habitCell(h, d))
      .join('') +
    `<button class="hpz" style="grid-column:span ${n}" data-a="hbe|${h.id}" aria-label="En pause">${pauseIcon}${n > 2 ? '<b>En pause</b>' : ''}${n > 5 ? `<span>depuis le ${shortDate(since)}</span>` : ''}</button>`
  );
};
export const habitPauseNote = h => {
  const since = pausedSince(h);
  return since
    ? `<div class="hpn">${pauseIcon}<p><b>En pause</b> <span>${since > state.today ? 'à partir du' : 'depuis le'} ${longDate(since)}</span><small>Rien n’est attendu, ta série est gardée.</small></p>${remote ? '' : renderPill('Reprendre', 'hpz|' + h.id, 1)}</div>`
    : '';
};
export const habitWeekHead = f =>
  [0, 1, 2, 3, 4, 5, 6]
    .map(i => addDays(f, i))
    .map(d => `<i class="${d == state.today ? 'now' : ''}" title="${shortDay(d)}">${dayLetter(d)}</i>`)
    .join('');
export const habitMonth = (h, f, fixed) => {
  const s = mondayOf(f),
    m = f.slice(0, 7);
  let c = [0, 1, 2, 3, 4, 5, 6].map(i => `<b>${dayLetter(addDays(s, i))}</b>`).join('');
  for (let k = 0; k < 42; k++) {
    const d = addDays(s, k);
    c += d.slice(0, 7) == m ? habitCell(h, d, 1, fixed) : '<i></i>';
  }
  return `<div class="hbg">${c}</div>`;
};
export const habitStatsRow = h => {
  const s = habitStats(h);
  return `<div class="hst">${[
    [s.now, 'de suite'],
    [s.best, 'meilleure série'],
    [s.month[1] ? s.month.join(' / ') : '–', 'ces 30 jours'],
    [s.total, 'en tout'],
  ]
    .map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`)
    .join('')}</div>`;
};
// Ses jours et sa période en une ligne, quand on ne peut pas les changer ici
export const habitSchedule = h => {
  const k = h.days.join('');
  return `<span>${
    k == '0123456'
      ? 'Tous les jours'
      : k == '12345'
        ? 'Du lundi au vendredi'
        : [1, 2, 3, 4, 5, 6, 0]
            .filter(i => h.days.includes(i))
            .map(i => dayNames[i])
            .join(' ')
  }</span>, <span>${h.from > state.today ? 'à partir du' : 'depuis le'} ${longDate(h.from)}</span>${h.to ? `, <span>jusqu’au ${longDate(h.to)}</span>` : ''}`;
};
export const habitSettings = h => {
  const k = h.days.join('');
  return `<div class="lab"><b>Quels jours</b></div><div class="hbd">${[1, 2, 3, 4, 5, 6, 0].map(i => renderPill(dayNames[i].replace('.', ''), `hday|${h.id}|${i}`, h.days.includes(i))).join('')}</div><div class="ps" style="margin-top:calc(5*var(--u))">${[
    ['Tous les jours', '0123456'],
    ['Du lundi au vendredi', '12345'],
  ]
    .map(([t, v]) => renderPill(t, `hdays|${h.id}|${v}`, k == v))
    .join(
      '',
    )}</div><div class="lab"><b>Période</b></div><div class="ps">${renderPill('Début : ' + shortDate(h.from) + ' ▾', 'dpick|hf|' + h.id)}${renderPill(h.to ? 'Fin : ' + shortDate(h.to) + ' ▾' : 'Choisir une fin', 'dpick|ht|' + h.id)}${renderPill('Sans fin', 'hto|' + h.id, !h.to)}</div>`;
};
export const habitColumn = (l, d, r) =>
  `<div class="hbl hb1">${l
    .slice(0, l.length > r ? r - 1 : r)
    .map(
      h =>
        `<button data-a="hck|${h.id}|${d}" role="checkbox" aria-checked="${!!h.log[d]}">${habitBox(h.log[d])}${renderInk(h, 15)}</button>`,
    )
    .join(
      '',
    )}${l.length > r ? `<button data-a="${goTo('hab', '')}"><b>${l.length - r + 1} de plus ›</b></button>` : ''}</div>`;
export const habitStrip = (d, r = 2) => {
  const l = visibleHabits(d),
    l0 = habitsOfDay(d),
    nf = d == state.today ? l0.filter(h => h.log[d]).length : 0;
  return l0.length
    ? `<h3>Habitudes ${nf ? doneToggle(nf) : ''}<span class="mo2"><button class="more" data-a="${goTo('hab', '')}">Grille ›</button></span></h3>${
        l.length
          ? `<div class="hbl">${l
              .slice(0, l.length > 3 * r ? 3 * r - 1 : 3 * r)
              .map(
                h =>
                  `<button data-a="hck|${h.id}|${d}" role="checkbox" aria-checked="${!!h.log[d]}">${habitBox(h.log[d])}${renderInk(h, 15)}</button>`,
              )
              .join(
                '',
              )}${l.length > 3 * r ? `<button data-a="${goTo('hab', '')}"><b>${l.length - 3 * r + 1} de plus ›</b></button>` : ''}</div>`
          : ''
      }`
    : '';
};
export const habitStripHeight = (d, r = 2) => {
  const n = visibleHabits(d).length;
  return habitsOfDay(d).length ? 27 + 24 * Math.min(r, Math.ceil(n / 3)) : 0;
};
