import { actions } from '../actions/registry.js';
import { habitMonths } from '../habits/habits.js';
import { weeksShown } from '../notebooks/weeks.js';
import { pageCount } from '../ink/zones.js';
import { flushDrafts } from './drafts.js';
import { addDays, mondayOf } from '../lib/dates.js';
import { root } from '../platform/env.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { render } from '../ui/refresh.js';

// Swipe with a finger: next day, week, month or page. Never while writing, nor with the palm right after.
export const turnPage = k => {
  const [n, a] = state.view;
  flushDrafts();
  session.message = '';
  if (n == 'day' || n == 'list') actions.go('day', addDays(a, k));
  else if (n == 'week' || n == 'rev') actions.go(n, addDays(a, 7 * k));
  else if (n == 'wks') {
    const to = weeksShown(a)[k > 0 ? 'after' : 'before'];
    if (to) actions.go(n, to);
  } else if (n == 'hab')
    actions.go(
      n,
      a[0] == 'm'
        ? 'm' + addDays(a.slice(1, 9) + '01', k > 0 ? 32 : -1).slice(0, 8) + '01'
        : 'w' + addDays(a.slice(1) || mondayOf(state.today), 7 * k),
    );
  else if (n == 'habit') {
    const [id, month] = a.split('~'),
      h = state.hab?.[id],
      to = h && habitMonths(h, month)[k > 0 ? 'after' : 'before'];
    if (to) actions.hbmo(id, to);
  } else if (n == 'cal') actions.go(n, addDays(a.slice(0, 8) + '01', k > 0 ? 32 : -1));
  else if (n == 'note') {
    const [q, p] = a.split('~'),
      x = (+p || 1) + k;
    if (x > 0 && x <= pageCount(q)) actions.npage(q, x);
  } else if (n == 'all') session.tasksFilter.n = Math.max(0, session.tasksFilter.n + k);
  else if (n == 'notes') session.notesFilter.n = Math.max(0, session.notesFilter.n + k);
  else if (n == 'meets') session.meetingsFilter.n = Math.max(0, session.meetingsFilter.n + k);
  render();
};
export let swipe = null;
export function listenForSwipes() {
  root.addEventListener(
    'touchstart',
    e => {
      const t = e.touches[0];
      swipe =
        e.touches.length == 1 &&
        !session.popup &&
        !session.lassoDraft &&
        !session.movePicks.size &&
        !session.stroke &&
        !e.target.closest('.month-track') &&
        Date.now() - session.lastPenAt > 1500 &&
        e.target.closest('.col') &&
        (session.penSeen || !e.target.closest('svg.zone:not([data-month])'))
          ? {
              x: t.clientX,
              y: t.clientY,
              at: Date.now(),
            }
          : null;
    },
    {
      passive: true,
    },
  );
  root.addEventListener(
    'touchend',
    e => {
      const s = swipe,
        t = e.changedTouches[0];
      swipe = null;
      if (!s || session.stroke || session.holdFired || session.lastPenAt >= s.at || Date.now() - s.at > 700)
        return;
      const x = t.clientX - s.x,
        y = t.clientY - s.y;
      if (Math.abs(x) > root.clientWidth * 0.15 && Math.abs(y) < Math.abs(x) * 0.5) turnPage(x < 0 ? 1 : -1);
    },
    {
      passive: true,
    },
  );
}
