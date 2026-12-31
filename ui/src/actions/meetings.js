import { signatureOf } from '../ink/strokes.js';
import { isRealDate, shiftTime } from '../lib/dates.js';
import { syncCalendar } from '../meetings/meetings.js';
import { native } from '../platform/env.js';
import { splitRows } from '../reading/convert.js';
import { readingKey, readingOf } from '../reading/readable.js';
import { titleText } from '../reading/title.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';

let titleRequest = 0;
const localMeeting = id => {
  if (!native || currentNotebook().arch || state.view[0] != 'meet' || state.view[1] != id) return;
  return state.meets.find(m => m.id == id && !m.ev);
};

export const meetingsActions = {
  calendarEditor(id) {
    const m = localMeeting(id);
    if (!m) return;
    if (!m.allDay && !m.h) {
      session.popup = { t: 'time', id };
      return;
    }
    // Android expects UTC midnight for all-day dates, local wall time otherwise.
    const start = new Date(`${m.d}T${m.allDay ? '00:00Z' : m.h}`),
      begin = start.getTime();
    if (
      !isRealDate(m.d) ||
      !Number.isFinite(begin) ||
      (!m.allDay && start.toTimeString().slice(0, 5) != m.h)
    ) {
      session.popup = { t: 'calendarDateError' };
      return;
    }
    // Only the title (t), never the private notes (z).
    const k = readingKey(m),
      v = titleText(m) || readingOf(m),
      sig = signatureOf(m.e),
      pending = v == null && !!sig && native.reader() == 'ready';
    session.popup = {
      t: 'calendarTitle',
      id,
      b: state.book,
      sig,
      begin,
      allDay: !!m.allDay,
      v: v || '',
      pending,
      request: ++titleRequest,
    };
    if (pending)
      native.readCalendarTitle(
        titleRequest,
        JSON.stringify([{ b: state.book, k, sig, l: splitRows(m.e.filter(e => !e.t)) }]),
      );
  },
  calendarSend() {
    const p = session.popup;
    if (p?.t != 'calendarTitle' || p.b != state.book || !localMeeting(p.id)) return;
    const title = p.v.trim();
    if (!title) return;
    session.popup = null;
    native.openCalendarEditor(title, p.begin, p.begin + (p.allDay ? 24 : 1) * 3600000, p.allDay);
  },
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
    if (k == 'day') m.allDay = 1;
    else delete m.allDay;
    m.h =
      k == 'x' || k == 'day'
        ? ''
        : k == 's'
          ? shiftTime(m.h || '09:00', +v)
          : k == 'h'
            ? v + ':' + (m.h ? b : '00')
            : a + ':' + v;
    m.own = 1;
    if (k != 'h' && k != 's') session.popup = null;
  },
  ag(result) {
    if (!result && !native.agenda()) return native.askAgenda();
    session.popup = { t: 'ag', l: [] };
    syncCalendar();
  },
  agset(id, b) {
    (state.ag ??= {})[id] = b || null;
    syncCalendar(!b);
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
