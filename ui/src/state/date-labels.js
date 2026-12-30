import { dayNames, language, monthNames } from '../i18n/language.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { state } from './store.js';

// Dates telles qu’on les lit à l’écran, dans la langue choisie.
export const weekLabel = s => {
  const d = parseDate(addDays(mondayOf(s), 3)),
    j = new Date(d.getFullYear(), 0, 1, 12);
  return (
    (language == 'en' ? 'W' : 'S') + String(1 + Math.floor(Math.round((d - j) / 864e5) / 7)).padStart(2, '0')
  );
};
export const shortDay = s => dayNames[parseDate(s).getDay()] + ' ' + parseDate(s).getDate();
export const shortDate = d =>
  shortDay(d) + (d.slice(0, 7) == state.today.slice(0, 7) ? '' : ' ' + monthNames[parseDate(d).getMonth()]);
export const longDate = d =>
  parseDate(d).getDate() + ' ' + monthNames[parseDate(d).getMonth()] + ' ' + parseDate(d).getFullYear();
