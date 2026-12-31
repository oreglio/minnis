import { monthNames } from '../i18n/language.js';
import { inkInNotebook } from '../ink/strokes.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { native } from '../platform/env.js';
import { typedInk } from '../state/schema.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { nextOccurrence } from '../tasks/schedule.js';

export const meetingsOfDay = d => {
  const order = m => (m.allDay ? '' : m.h || 'z');
  return state.meets.filter(m => m.d == d).sort((a, b) => order(a).localeCompare(order(b)));
};

// Repeated meeting: the next one is created once the date has passed, one at a time; it remembers the
// previous one (pv)
export const createNextMeetings = () => {
  for (const b of state.books) {
    if (b.arch) continue;
    const x = notebookData(b.id);
    for (const m of [...(x?.meets || [])]) {
      if (!m.rep || m.nx || m.d >= state.today) continue;
      addNextMeeting(x, m);
    }
  }
};
export const addNextMeeting = (x, m) => {
  const y = addDays(state.today, -1),
    s = m.s || m.d,
    d = nextOccurrence(m.rep, s > y ? s : y),
    id = 'm' + ++state.n;
  x.meets.push({
    id,
    d,
    s: d,
    h: m.h,
    ...(m.allDay ? { allDay: 1 } : {}),
    place: m.place,
    e: inkInNotebook(x, m),
    ...(m.tv && { tx: m.tx, tv: 1 }),
    rep: m.rep,
    pv: m.id,
  });
  m.nx = id;
};
// All the meetings of the notebook, in groups: coming ones from nearest to furthest, then past ones by month,
// latest first
export const openTasksOf = m => state.items.filter(i => i.k == 't' && !i.done && i.src?.z == m.id).length;
export const groupMeetings = (f, p) => {
  const d = state.today,
    nw = addDays(mondayOf(d), 7),
    h = m => m.h || 'z',
    A = state.meets.filter(m => !p || m.place == p),
    G = new Map(),
    put = (k, m) => (G.has(k) ? G.get(k).push(m) : G.set(k, [m])),
    up = A.filter(m => m.d >= d).sort((a, b) => a.d.localeCompare(b.d) || h(a).localeCompare(h(b))),
    old = A.filter(m => m.d < d).sort((a, b) => b.d.localeCompare(a.d) || h(b).localeCompare(h(a)));
  if (f != 'old')
    for (const m of up) put(m.d == d ? 'Aujourd’hui' : m.d < nw ? 'Cette semaine' : 'Plus tard', m);
  if (f != 'next')
    for (const m of old) {
      const t = monthNames[parseDate(m.d).getMonth()];
      put('Passées, ' + t + ' ' + m.d.slice(0, 4), m);
    }
  return {
    G,
    up: up.length,
    old: old.length,
  };
};
// Only objects from a live read can authorize a provider operation. Undo and restore
// create new objects and deliberately do not copy these links.
export let calendarLinks = new WeakMap();

// Only a complete read can establish that an imported meeting was deleted.
export const syncCalendar = (unlink = false) => {
  const popup = session.popup?.t == 'ag' ? session.popup : null,
    ids = Object.keys(state.ag || {}).filter(k => state.ag[k]);
  if (session.clearing || session.stroke || Object.keys(session.drafts).length || (!popup && !ids.length))
    return false;
  calendarLinks = new WeakMap();
  const report = status => {
    if (popup) popup.status = status;
    return false;
  };
  if (popup) popup.l = [];
  if (!native.agenda()) return report('denied');
  let events = [];
  try {
    const calendars = JSON.parse(native.calendars());
    if (!Array.isArray(calendars)) return report('unavailable');
    if (popup) popup.l = calendars;
    if (!calendars.length) return report('empty');
    const missing = ids.filter(id => !calendars.some(c => c.id == id));
    if (missing.length) {
      if (popup) popup.l.push(...missing.map(id => ({ id, missing: true })));
      return report('missing');
    }
    if (!ids.length) {
      report('choose');
      if (!unlink) return false;
    } else {
      events = JSON.parse(native.events(JSON.stringify(ids), 30));
      if (!Array.isArray(events) || events.some(v => !ids.includes(v.c) || !v.k || !v.d))
        return report('unavailable');
      // Count provider instances, not the separate day rows of a multi-day meeting.
      if (popup)
        for (const calendar of calendars)
          if (state.ag[calendar.id]) calendar.count = events.filter(v => v.c == calendar.id).length;
      state.agAt = Date.now();
      report(events.length ? 'ok' : 'none');
    }
  } catch {
    return report(native.agenda() ? 'unavailable' : 'denied');
  }
  return mergeCalendar(events);
};

// Continuations are keyed by date, not by their position in the moving import window.
function* calendarDays(events, end) {
  for (const v of events) {
    const last = v.last || v.d;
    for (let d = v.d < state.today ? state.today : v.d; d <= last && d <= end; d = addDays(d, 1))
      yield d == v.d ? v : { ...v, start: v.d, time: v.h, d, k: v.k + '/day/' + d, h: '' };
  }
}

// The calendar is right, except for what you changed here (own) or deleted (agx).
const mergeCalendar = events => {
  const end = addDays(state.today, 30),
    seen = new Set(),
    sig = () => JSON.stringify(state.books.map(b => notebookData(b.id).meets)),
    was = sig();
  for (const v of calendarDays(events, end)) {
    const b = state.ag[v.c],
      x = notebookData(b);
    if (!x || state.books.find(q => q.id == b).arch) continue;
    seen.add(b + '|' + v.k);
    if (state.agx?.includes(b + '|' + v.k)) continue;
    let m = x.meets.find(m => m.ev == v.k);
    const e = typedInk(v.t || 'Sans titre');
    if (!m) {
      m = {
        id: 'm' + ++state.n,
        d: v.d,
        h: v.h,
        ...(v.allDay ? { allDay: 1 } : {}),
        place: null,
        ev: v.k,
        e,
      };
      x.meets.push(m);
    } else {
      if (!m.own) {
        m.d = v.d;
        m.h = v.h;
        if (v.allDay) m.allDay = 1;
        else delete m.allDay;
      }
      if (m.e?.length == 1 && m.e[0].t) m.e = e;
    }
    if (v.link) calendarLinks.set(m, { ...v, start: v.start || v.d, time: v.time ?? v.h });
  }
  for (const b of state.books) {
    if (b.arch) continue;
    const x = notebookData(b.id);
    x.meets = x.meets.filter(
      m =>
        !m.ev ||
        m.own ||
        m.e?.some(s => s.p) ||
        m.place ||
        m.d < state.today ||
        m.d > end ||
        seen.has(b.id + '|' + m.ev) ||
        x.zones[m.id]?.length ||
        x.items.some(i => [i, ...(i.links || [])].some(o => o.src?.z == m.id)),
    );
  }
  return was != sig();
};
