import { habitsOfDay, isHabitDay, visibleHabits } from './habits.js';
import { dayNames } from '../i18n/language.js';
import { renderInk } from '../ink/strokes.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { shortDay } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { doneToggle } from '../tasks/rows.js';
import { goTo } from '../ui/components.js';

// hsel : null hors sélection, sinon les habitudes choisies. Le bouton du nom couvre alors toute la ligne.
export const habitNameButton = h =>
  `<button class="hbn" data-a="${session.habitSelection ? 'hbk|' + h.id + `" role="checkbox" aria-checked="${session.habitSelection.has(h.id)}` : 'hbe|' + h.id + '" aria-label="Régler l’habitude'}">${session.habitSelection ? '<i class="dot"></i>' : ''}`;
export const habitBox = on =>
  `<span class="bx ${state.hbf == 'c' ? 'n' : 't'} ${on ? 'on' : ''}">${on && state.hbf != 'c' ? '✓' : ''}</span>`;
export const dayLetter = d => dayNames[parseDate(d).getDay()][0].toUpperCase();
// num : dans le motif du mois, sans lettre. jn : la veille est faite aussi, le ruban les relie (jamais du dimanche au lundi)
export const habitCell = (h, d, num) => {
  const on = !!h.log[d],
    y = addDays(d, -1),
    jn = on && h.log[y] && parseDate(d).getDay() != 1 && (!num || y.slice(0, 7) == d.slice(0, 7)),
    c = `${num ? 'hbm' : 'hbc'} ${on ? 'on' : ''} ${jn ? 'jn' : ''} ${d == state.today ? 'now' : ''} ${state.hbf == 'c' ? 'hbq' : ''}`,
    x = num ? '' : '<b></b>';
  if (!on && !isHabitDay(h, d)) return `<i class="${c} hbx">${x}</i>`;
  return d > state.today
    ? `<span class="${c} hbf">${x}</span>`
    : `<button class="${c}" data-a="hck|${h.id}|${d}" role="checkbox" aria-checked="${on}" aria-label="${shortDay(d)}">${x}</button>`;
};
export const habitWeekHead = f =>
  [0, 1, 2, 3, 4, 5, 6]
    .map(i => addDays(f, i))
    .map(d => `<i class="${d == state.today ? 'now' : ''}" title="${shortDay(d)}">${dayLetter(d)}</i>`)
    .join('');
export const habitMonth = (h, f) => {
  const s = mondayOf(f),
    m = f.slice(0, 7);
  let c = [0, 1, 2, 3, 4, 5, 6].map(i => `<b>${dayLetter(addDays(s, i))}</b>`).join('');
  for (let k = 0; k < 42; k++) {
    const d = addDays(s, k);
    c += d.slice(0, 7) == m ? habitCell(h, d, 1) : '<i></i>';
  }
  return `<div class="hbg">${c}</div>`;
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
