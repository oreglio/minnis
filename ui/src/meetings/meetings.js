import { monthNames } from '../i18n/language.js';
import { inkInNotebook } from '../ink/strokes.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { native } from '../platform/env.js';
import { typedInk } from '../state/schema.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { nextOccurrence } from '../tasks/schedule.js';

// Repeated meeting: the next one is created once the date has passed, one at a time; it remembers the
// previous one (pv)
export const createNextMeetings = () => {
  for (const b of state.books) {
    if (b.arch) continue;
    const x = notebookData(b.id);
    for (const m of [...(x?.meets || [])]) {
      if (!m.rep || m.nx || m.d >= state.today) continue;
      const y = addDays(state.today, -1),
        s = m.s || m.d,
        d = nextOccurrence(m.rep, s > y ? s : y),
        id = 'm' + ++state.n;
      x.meets.push({
        id,
        d,
        s: d,
        h: m.h,
        place: m.place,
        e: inkInNotebook(x, m),
        ...(m.tv && { tx: m.tx, tv: 1 }),
        rep: m.rep,
        pv: m.id,
      });
      m.nx = id;
    }
  }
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
// Android calendar -> meetings. The calendar is right, except for what you changed here (own) or deleted
// (agx).
export const syncCalendar = () => {
  if (!state.ag || session.stroke || Object.keys(session.drafts).length) return false;
  let l = null;
  try {
    l = JSON.parse(native.events(JSON.stringify(Object.keys(state.ag).filter(k => state.ag[k])), 30));
  } catch {}
  if (!l) return false;
  const end = addDays(state.today, 30),
    seen = new Set(),
    sig = () => JSON.stringify(state.books.map(b => notebookData(b.id).meets)),
    was = sig();
  for (const v of l) {
    const b = state.ag[v.c],
      x = notebookData(b);
    if (!x || state.books.find(q => q.id == b).arch) continue;
    seen.add(b + '|' + v.k);
    if (state.agx?.includes(b + '|' + v.k)) continue;
    const m = x.meets.find(m => m.ev == v.k),
      e = typedInk(v.t || 'Sans titre');
    if (!m)
      x.meets.push({
        id: 'm' + ++state.n,
        d: v.d,
        h: v.h,
        place: null,
        ev: v.k,
        e,
      });
    else {
      if (!m.own) {
        m.d = v.d;
        m.h = v.h;
      }
      if (m.e?.[0]?.t) m.e = e;
    }
  }
  for (const b of state.books) {
    const x = notebookData(b.id);
    x.meets = x.meets.filter(
      m =>
        !m.ev ||
        m.own ||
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
