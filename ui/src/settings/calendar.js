import { dayNames, monthNames } from '../i18n/language.js';
import { addDays, mondayOf, parseDate, periodEnd } from '../lib/dates.js';
import { hasDates, notebookWeeks } from '../notebooks/places.js';
import { longDate, weekLabel } from '../state/date-labels.js';
import { currentNotebook } from '../state/store.js';
import { renderPill } from '../ui/components.js';

// Dates du carnet, comme dans Minnis : du lundi de la semaine de début à la semaine de fin, numéros du calendrier
export const renderMonthPicker = (f, a, on, min = '') => {
  const s = mondayOf(f),
    mo = parseDate(f).getMonth();
  return `<div class="ps" style="align-items:center;justify-content:space-between;margin-top:calc(6*var(--u))">${renderPill('‹', 'bmon|' + addDays(f, -1).slice(0, 8) + '01')}<b style="font-size:calc(11*var(--u))">${monthNames[mo]} ${parseDate(f).getFullYear()}</b>${renderPill('›', 'bmon|' + addDays(f, 32).slice(0, 8) + '01')}</div><div class="dg">${[
    1, 2, 3, 4, 5, 6, 0,
  ]
    .map(i => dayNames[i][0].toUpperCase())
    .map(x => `<span>${x}</span>`)
    .join('')}${Array.from(
    {
      length: 42,
    },
    (_, i) => addDays(s, i),
  )
    .map(d =>
      parseDate(d).getMonth() != mo
        ? '<i></i>'
        : d < min
          ? `<i>${parseDate(d).getDate()}</i>`
          : renderPill(parseDate(d).getDate(), a + '|' + d, d == on),
    )
    .join('')}</div>`;
};
export const renderNotebookDates = (L, G, more) => {
  const b = hasDates(currentNotebook()) ? currentNotebook() : {};
  return G(
    'Carnet ouvert',
    b.from
      ? notebookWeeks().length + ' semaines, de ' + weekLabel(b.from) + ' à ' + weekLabel(b.to)
      : 'chaque carnet a ses dates',
    L(
      'Dates',
      renderPill('Début : ' + (b.from ? longDate(b.from) : 'choisir') + ' ▾', 'bdate|from') +
        renderPill('Fin : ' + (b.to ? longDate(b.to) : 'choisir') + ' ▾', 'bdate|to'),
    ) +
      L(
        'Durée',
        [
          [1, '1 mois'],
          [3, '3 mois'],
          [6, '6 mois'],
          [12, '1 an'],
          [24, '2 ans'],
        ]
          .map(([n, t]) => renderPill(t, 'blen|' + n, !!b.from && b.to == periodEnd(b.from, n)))
          .join(''),
      ) +
      more,
  );
};
