import { dayNumber, monthNames, shortMonthNames } from '../i18n/language.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { placeName } from '../notebooks/names.js';
import { notebookLength, weekTitle, weeksShown } from '../notebooks/weeks.js';
import { remote } from '../platform/env.js';
import { weekLabel, weekMonth } from '../state/date-labels.js';
import { currentNotebook, state } from '../state/store.js';
import { openPlaceTasks } from '../tasks/queries.js';
import { weekOf } from '../tasks/schedule.js';
import { goTo, renderHeader, renderPill } from '../ui/components.js';

const count = (n, one, many = one + 's') => n && `${n} ${n > 1 ? many : one}`;
const dayAndMonth = d => `${dayNumber(parseDate(d).getDate())} ${shortMonthNames[parseDate(d).getMonth()]}`;
const monthName = month => {
  const name = monthNames[+month.slice(5) - 1];
  return name[0].toUpperCase() + name.slice(1);
};
// Tasks and meetings by week, in one pass. Same rule as the days: a done task counts the week it was done, a
// late one counts now.
const contentsByWeek = () => {
  const now = mondayOf(state.today),
    weeks = {},
    at = m => (weeks[m] ??= { open: [], done: [], meetings: 0 });
  for (const i of openPlaceTasks()) {
    if (i.done) at(mondayOf(i.done)).done.push(i);
    else if (i.due || i.w) {
      const m = i.due ? mondayOf(i.due) : weekOf(i);
      at(m < now ? now : m).open.push(i);
    }
  }
  for (const m of state.meets) at(mondayOf(m.d)).meetings++;
  return m => weeks[m] || { open: [], done: [], meetings: 0 };
};
const PENCIL = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16l1-4L14 3l3 3-9 9z"/></svg>';
const timeOf = m => {
  const now = mondayOf(state.today);
  return m < now ? 'past' : m == now ? 'now' : '';
};
const renderWeekLine = (m, { open, done, meetings }) => {
  const past = timeOf(m) == 'past',
    end = addDays(m, 6),
    counts = [
      open.length ? open.length + ' à faire' : count(done.length, 'faite'),
      count(meetings, 'réunion'),
    ];
  const line = `<button class="wk ${timeOf(m)}" data-a="${goTo('week', m)}"><span class="p">${weekLabel(m)}</span><span>${dayNumber(parseDate(m).getDate())} au ${m.slice(0, 7) == end.slice(0, 7) ? dayNumber(parseDate(end).getDate()) : dayAndMonth(end)}</span><span class="wt">${weekTitle(m) ? placeName('W' + m, 16) : ''}</span><small>${counts.filter(Boolean).join(', ') || (past ? '' : 'libre')}</small></button>`,
    pencil =
      remote || currentNotebook().arch
        ? ''
        : `<button class="wp ${timeOf(m)} ${weekTitle(m) ? 'on' : ''}" data-a="name|W${m}" aria-label="Titre de ${weekLabel(m)}">${PENCIL}</button>`;
  return `<div class="wr">${line}${pencil}</div>`;
};
const renderWeekBox = (m, { open, meetings }) => {
  const what =
    timeOf(m) == 'past' ? '' : open.length ? open.length + ' à faire' : meetings ? meetings + ' réu.' : '';
  return `<button class="p wb ${timeOf(m)} ${weekTitle(m) ? 'ti' : ''}" data-a="${goTo('week', m)}">${weekLabel(m)}<small><span class="raw">${dayAndMonth(m)}${what && ', '}</span>${what && `<span>${what}</span>`}</small></button>`;
};

export const weeksPages = {
  // Every week, to find one's way: as a list with what is in them, or a whole year at a glance
  wks(anchor) {
    const asYear = state.wv == 'y',
      { weeks, before, after, year } = weeksShown(anchor),
      contents = contentsByWeek(),
      months = [...new Set(weeks.map(weekMonth))],
      total = notebookLength(),
      ofMonth = x => weeks.filter(m => weekMonth(m) == x),
      years = new Set(months.map(x => x.slice(0, 4))).size;
    return (
      renderHeader(
        '',
        'Semaines',
        total
          ? weeks.length == total
            ? count(total, 'semaine') + ' dans ce carnet'
            : `${weekLabel(weeks[0])} à ${weekLabel(weeks.at(-1))}, sur ${total} semaines dans ce carnet`
          : asYear
            ? `${weeks.length} semaines en ${year}`
            : `${weekLabel(weeks[0])} à ${weekLabel(weeks.at(-1))}`,
        (before ? renderPill('‹ ' + (year ? year - 1 : 'Avant'), goTo('wks', before)) : '') +
          (after ? renderPill((year ? year + 1 : 'Après') + ' ›', goTo('wks', after)) : '') +
          '<i class="gap"></i>' +
          renderPill('Liste', 'cfg|wv|', !asYear) +
          renderPill('Année', 'cfg|wv|y', asYear),
      ) +
      (asYear
        ? `<div class="wy">${months
            .map(
              x =>
                `<b>${monthName(x)}${years > 1 ? ` <i class="raw">${x.slice(0, 4)}</i>` : ''}</b><div>${ofMonth(
                  x,
                )
                  .map(m => renderWeekBox(m, contents(m)))
                  .join('')}</div>`,
            )
            .join('')}</div>`
        : `<div class="wl">${months
            .map(
              x =>
                `<h4>${monthName(x)} <i class="raw">${x.slice(0, 4)}</i></h4>${ofMonth(x)
                  .map(m => renderWeekLine(m, contents(m)))
                  .join('')}`,
            )
            .join('')}</div>`)
    );
  },
};
