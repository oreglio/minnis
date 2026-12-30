// Dates: always local YYYY-MM-DD strings
export const parseDate = s => {
  const [a, b, c] = s.split('-').map(Number);
  return new Date(a, b - 1, c, 12);
};
export const toIso = d =>
  d.getFullYear() +
  '-' +
  String(d.getMonth() + 1).padStart(2, '0') +
  '-' +
  String(d.getDate()).padStart(2, '0');
export const addDays = (s, n) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toIso(d);
};
export const mondayOf = s => addDays(s, -((parseDate(s).getDay() + 6) % 7));
export const addMonths = (d, n) => {
  const x = parseDate(d),
    j = x.getDate();
  x.setDate(1);
  x.setMonth(x.getMonth() + n);
  x.setDate(Math.min(j, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
  return toIso(x);
};
export const periodEnd = (d, n) => addDays(addMonths(d, n), -1);
// A damaged backup must not stop the app from opening: invalid dates = no dates
export const isRealDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && toIso(parseDate(d)) == d;

// '09:00' and -5 gives '08:55'. Stays within the day
export const shiftTime = (time, minutes) => {
  const [h, m] = time.split(':').map(Number),
    t = Math.min(23 * 60 + 55, Math.max(0, h * 60 + m + minutes));
  return [Math.floor(t / 60), t % 60].map(n => String(n).padStart(2, '0')).join(':');
};
