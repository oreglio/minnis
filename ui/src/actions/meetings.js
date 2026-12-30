import { shiftTime } from '../lib/dates.js';
import { syncCalendar } from '../meetings/meetings.js';
import { native } from '../platform/env.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';

export const meetingsActions = {
  mtime(id) {
    session.popup = {
      t: 'time',
      id,
    };
  },
  hset(k, v) {
    saveUndoPoint();
    const m = state.meets.find(m => m.id == session.popup.id),
      [a, b] = (m.h || '09:00').split(':');
    // s: a few minutes earlier or later, and the window stays open to tap again
    m.h =
      k == 'x'
        ? ''
        : k == 's'
          ? shiftTime(m.h || '09:00', +v)
          : k == 'h'
            ? v + ':' + (m.h ? b : '00')
            : a + ':' + v;
    m.own = 1;
    if (k != 'h' && k != 's') session.popup = null;
  },
  ag() {
    if (!native.agenda()) return native.askAgenda();
    session.popup = {
      t: 'ag',
      l: JSON.parse(native.calendars()),
    };
  },
  agset(id, b) {
    (state.ag ??= {})[id] = b || null;
    syncCalendar();
  },
  mf(k, v) {
    session.meetingsFilter[k] = k == 'n' ? +v : v;
    if (k != 'n') session.meetingsFilter.n = 0;
  },
  nf(k, v) {
    session.notesFilter[k] = k == 'n' ? +v : v;
    if (k != 'n') session.notesFilter.n = 0;
  },
};
