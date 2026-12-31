import { actions } from './registry.js';
import { addNextMeeting, calendarLinks } from '../meetings/meetings.js';
import { native } from '../platform/env.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';

const selected = p =>
  p?.t == 'removeMeeting' &&
  p.book == state.book &&
  !currentNotebook().arch &&
  state.view[0] == 'meet' &&
  state.view[1] == p.m.id &&
  state.meets.includes(p.m);

const removeRows = p => {
  const rows = p.link ? state.meets.filter(m => calendarLinks.get(m)?.link == p.link) : [p.m];
  if (p.link) session.history = [];
  else saveUndoPoint();
  for (const m of rows) {
    if (p.link && (state.zones[m.id]?.length || m.e?.some(s => s.p))) {
      delete m.ev;
      delete m.own;
      calendarLinks.delete(m);
      continue;
    }
    if (!m.ev && m.rep && !m.nx) addNextMeeting(state, m);
    const previous = state.meets.find(row => row.id == m.pv),
      next = state.meets.find(row => row.id == m.nx);
    if (previous && next) previous.nx = next.id;
    if (next) next.pv = previous?.id;
    // A provider deletion isn't a request to hide a future event reusing this Android ID.
    if (p.link) delete m.ev;
    actions.rm1('m', state.book, m.id);
    delete state.zt?.[m.id];
    delete state.zp?.[m.id];
    for (const k in state.ocr)
      if (k == 't' + m.id || k == 'z' + m.id || k.startsWith('z' + m.id + '~')) delete state.ocr[k];
  }
  state.back = state.back.filter(
    ([page, id]) =>
      !rows.some(m => (page == 'meet' && id == m.id) || (page == 'note' && id.startsWith(m.id + '~'))),
  );
  session.popup = p.link ? { t: 'removalResult', result: 'deleted' } : null;
  actions.back();
};

const submit = (p, afterPermission) => {
  if (!selected(p) || !p.link || p.target?.mode != 'delete' || calendarLinks.get(p.m)?.link != p.link) return;
  const result = afterPermission ? native.finishRemoval(p.link) : native.removeCalendarEvent(p.link);
  if (result == 'permission') p.waiting = true;
  else if (result == 'deleted') removeRows(p);
  else session.popup = { t: 'removalResult', result };
};

export const deletionActions = {
  removeMeeting(id) {
    const m = state.meets.find(x => x.id == id);
    if (!m || currentNotebook().arch || state.view[0] != 'meet' || state.view[1] != id) return;
    const source = calendarLinks.get(m),
      link = source?.link,
      target = link && JSON.parse(native.prepareRemoval(link));
    session.popup = { t: 'removeMeeting', book: state.book, m, link, target, source };
  },
  confirmRemoval() {
    const p = session.popup;
    if (!selected(p) || p.waiting) return;
    if (!p.m.ev) return removeRows(p);
    if (p.target?.mode == 'delete') return submit(p, false);
    if (p.target && p.link) {
      session.popup = null;
      native.viewOccurrence(p.link);
    }
  },
  removalPermission(link, granted) {
    const p = session.popup;
    if (!selected(p) || !p.waiting || p.link != link) return;
    if (granted) submit(p, true);
    else session.popup = { t: 'removalResult', result: 'denied' };
  },
};
