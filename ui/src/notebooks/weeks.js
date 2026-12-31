import { addDays, mondayOf } from '../lib/dates.js';
import { weekMonth } from '../state/date-labels.js';
import { currentNotebook, state } from '../state/store.js';
import { hasDates } from './places.js';

// The Weeks page: which weeks it shows. A notebook with dates stops at its first and last week; without
// dates, there is no end on either side.
// The title of a week is kept with the names of projects and lists, under W and its Monday: it is backed up,
// synced, searched and turned to text the same way.
export const isWeekTitle = k => /^W\d{4}-/.test(k);
export const weekTitle = m => state.names['W' + m];
export const LIST_LENGTH = 13;
const MONTHS_PER_PAGE = 12;

const weeksBetween = (first, last) => {
  const weeks = [];
  for (let m = first; m <= last; m = addDays(m, 7)) weeks.push(m);
  return weeks;
};
const bounds = () => {
  const b = currentNotebook();
  return hasDates(b) ? [mondayOf(b.from), mondayOf(b.to)] : null;
};
const clamp = (m, limits) => (!limits ? m : m < limits[0] ? limits[0] : m > limits[1] ? limits[1] : m);

// anchor: the first week shown, or '' for around today. before and after: the anchors of the pages next to
// this one, '' when there is none.
export const weekList = anchor => {
  const limits = bounds(),
    span = 7 * (LIST_LENGTH - 1),
    wanted = anchor ? mondayOf(anchor) : addDays(clamp(mondayOf(state.today), limits), -14),
    // The last page is full too, rather than one lonely week
    first = clamp(limits && addDays(wanted, span) > limits[1] ? addDays(limits[1], -span) : wanted, limits),
    last = clamp(addDays(first, span), limits);
  return {
    weeks: weeksBetween(first, last),
    before: limits && first <= limits[0] ? '' : clamp(addDays(first, -span - 7), limits),
    after: limits && last >= limits[1] ? '' : addDays(last, 7),
  };
};
// By month. Without dates, a calendar year. With dates, the whole notebook when it fits: a year from
// January 1 can touch 13 months, since its first week may belong to December.
export const weekYearPage = anchor => {
  const limits = bounds(),
    // The list starts two weeks before today: its middle says better which year is being looked at
    around = clamp(anchor ? addDays(mondayOf(anchor), 42) : mondayOf(state.today), limits);
  if (!limits) {
    const year = +weekMonth(around).slice(0, 4),
      firstOf = y => {
        const m = mondayOf(y + '-01-01');
        return weekMonth(m) < y + '-01' ? addDays(m, 7) : m;
      };
    return {
      weeks: weeksBetween(firstOf(year), addDays(firstOf(year + 1), -7)),
      before: firstOf(year - 1),
      after: firstOf(year + 1),
      year,
    };
  }
  const all = weeksBetween(...limits),
    months = [...new Set(all.map(weekMonth))],
    size = months.length <= MONTHS_PER_PAGE + 1 ? months.length : MONTHS_PER_PAGE,
    page = Math.floor(months.indexOf(weekMonth(around)) / size),
    firstOfPage = p => all.find(m => weekMonth(m) == months[p * size]) || '',
    shown = months.slice(page * size, (page + 1) * size);
  return {
    weeks: all.filter(m => shown.includes(weekMonth(m))),
    before: page ? firstOfPage(page - 1) : '',
    after: firstOfPage(page + 1),
  };
};
export const weeksShown = anchor => (state.wv == 'y' ? weekYearPage(anchor) : weekList(anchor));
export const notebookLength = () => (bounds() ? weeksBetween(...bounds()).length : 0);
