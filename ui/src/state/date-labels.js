import {
  dayMonthYear,
  dayNames,
  dayNumber,
  dayWithMonth,
  longDayNames,
  weekLetter,
} from '../i18n/language.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { state } from './store.js';

// Dates as they read on screen, in the chosen language.
// Weeks start on Monday and are stored by it: the number is only shown. state.wn 'jan1': the week holding
// January 1 is number 1, as in many US calendars. Otherwise ISO: a week belongs to the year of its Thursday.
const lastDayToCount = () => (state.wn == 'jan1' ? 6 : 3);
// The month a week belongs to, by the same day as its number: a week is in one month only
export const weekMonth = s => addDays(mondayOf(s), lastDayToCount()).slice(0, 7);
export const weekYear = s => parseDate(addDays(mondayOf(s), lastDayToCount())).getFullYear();
export const weekLabel = s => {
  const d = parseDate(addDays(mondayOf(s), lastDayToCount())),
    j = new Date(d.getFullYear(), 0, 1, 12);
  return weekLetter() + String(1 + Math.floor(Math.round((d - j) / 864e5) / 7)).padStart(2, '0');
};
export const shortDay = s => dayNames[parseDate(s).getDay()] + ' ' + dayNumber(parseDate(s).getDate());
// lun. 3 mars, whatever the month
export const shortDayAndMonth = s => {
  const d = parseDate(s);
  return dayNames[d.getDay()] + ' ' + dayWithMonth(d.getDate(), d.getMonth());
};
export const shortDate = d => (d.slice(0, 7) == state.today.slice(0, 7) ? shortDay(d) : shortDayAndMonth(d));
export const longDay = s => longDayNames[parseDate(s).getDay()] + ' ' + dayNumber(parseDate(s).getDate());
export const longDayAndMonth = s => {
  const d = parseDate(s);
  return longDayNames[d.getDay()] + ' ' + dayWithMonth(d.getDate(), d.getMonth());
};
export const longDate = s => {
  const d = parseDate(s);
  return dayMonthYear(d.getDate(), d.getMonth(), d.getFullYear());
};
