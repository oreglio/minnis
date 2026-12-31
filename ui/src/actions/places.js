import { actions } from './registry.js';
import { readTextOf } from '../ink/strokes.js';
import { autoReadFlag } from '../input/drafts.js';
import { allPlaces, nextPlaceCode } from '../notebooks/places.js';
import { isWeekTitle } from '../notebooks/weeks.js';
import { startAutoReading } from '../reading/convert.js';
import { readTitle } from '../reading/title.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { keepOwnInk } from '../tasks/remove.js';
import { moveToPlace } from '../tasks/schedule.js';
import { selectedPlaces } from '../ui/components.js';

export const placesActions = {
  pick(...f) {
    const v =
      f[0] == 'opt'
        ? session.lassoDraft.place
        : f[0] == 'item'
          ? state.items.find(i => i.id == f[1]).place
          : null;
    session.popup = {
      t: 'pick',
      f,
      v,
    };
  },
  choose(k) {
    const f = session.popup.f;
    if (f[0] == 'opt') session.lassoDraft.place = k || null;
    else if (f[0] == 'filt') {
      session.tasksFilter.p = k || null;
      session.tasksFilter.n = 0;
    } else if (f[0] == 'mfil') {
      session.meetingsFilter.p = k || null;
      session.meetingsFilter.n = 0;
    } else if (f[0] == 'nfil') {
      session.notesFilter.p = k || null;
      session.notesFilter.n = 0;
    } else if (f[0] == 'bulk') {
      actions.bulk('place', k);
    } else {
      saveUndoPoint();
      f[0] == 'item'
        ? moveToPlace(
            state.items.find(i => i.id == f[1]),
            k,
          )
        : (state.meets.find(m => m.id == f[1]).place = k || null);
    }
    session.popup = null;
  },
  name(k) {
    const title = isWeekTitle(k) && state.names[k];
    session.popup = {
      t: 'name',
      k,
      f: session.popup?.f,
      // A title is completed or erased; a name is written again
      e: title ? [...(title.e || [])] : [],
      asText: title ? !!readTextOf(title) || !!title.av : !!state.aa,
    };
    readTitle();
  },
  nameaa() {
    session.popup.asText = !session.popup.asText;
    readTitle();
  },
  // Saved empty, the title goes away
  titleok() {
    const { k, e, asText, tx } = session.popup,
      old = state.names[k];
    session.popup = null;
    if (!e.length && !old) return;
    saveUndoPoint();
    state.names = { ...state.names };
    delete state.names[k];
    if (!e.length) return;
    const title = { e };
    if (tx || old?.tx) title.tx = tx || old.tx;
    // Already read, or corrected by hand, and the ink has not moved: nothing to read again
    if (asText && !readTextOf({ ...title, tv: 1 })) title.av = 1;
    else if (asText) title.tv = 1;
    state.names[k] = title;
    setTimeout(startAutoReading);
  },
  // Keeps what was just written, then corrects its text; ink that changed is read again instead
  namefix() {
    const k = session.popup.k;
    actions.titleok();
    if (readTextOf(state.names[k] || {})) actions.txe('n' + k);
  },
  nameclr() {
    session.popup.e = [];
    readTitle();
  },
  nameok() {
    if (isWeekTitle(session.popup.k)) return actions.titleok();
    if (!session.popup.e.length) return;
    saveUndoPoint();
    let k = session.popup.k;
    const f = session.popup.f,
      e = session.popup.e;
    if (k[0] == '+' && 'CKDE'.includes(k[1])) {
      session.popup = null;
      setTimeout(startAutoReading);
      return actions.newbook(
        {
          e,
          ...autoReadFlag(),
        },
        k.slice(2),
        k[1],
      );
    }
    if (k[0] == 'C') {
      state.books.find(b => b.id == k.slice(1)).n = {
        e,
        ...autoReadFlag(),
      };
      session.popup = null;
      setTimeout(startAutoReading);
      return;
    }
    if (k[0] == '+') k = nextPlaceCode(state.names, k[1]);
    state.names = {
      ...state.names,
      [k]: {
        ...state.names[k],
        t: undefined,
        e,
        ...autoReadFlag(),
      },
    };
    setTimeout(startAutoReading);
    if (f) actions.choose(k);
    else if (state.view[0] == 'hub') {
      session.popup = null;
      selectedPlaces.clear();
    } else {
      session.popup = null;
      session.railScroll[k[0] == 'P' ? 'rp' : 'rb'] = 9999;
      actions.go(k[0] == 'P' ? 'proj' : 'bl', k);
    }
  },
  hub(c) {
    selectedPlaces.clear();
    actions.go('hub', c);
  },
  hsel(k) {
    if (!k) selectedPlaces.clear();
    else selectedPlaces.has(k) ? selectedPlaces.delete(k) : selectedPlaces.add(k);
  },
  hopen() {
    saveUndoPoint();
    for (const k of selectedPlaces) state.names[k].arch = null;
    session.message = 'Rouvert';
    selectedPlaces.clear();
  },
  hdel(k) {
    session.popup = {
      t: 'hdel',
      l: k ? [k] : [...selectedPlaces].sort(),
    };
  },
  // Only from the archives. Meetings stay on their day, without a project.
  hdelok() {
    const l = session.popup.l.filter(k => state.names[k]?.arch);
    session.popup = null;
    selectedPlaces.clear();
    if (!l.length) return;
    saveUndoPoint();
    const c = l[0][0];
    for (const i of state.items.filter(i => l.includes(i.place))) actions.rmi(state, i.id);
    for (const m of state.meets) if (l.includes(m.place)) m.place = null;
    keepOwnInk(state, new Set(l));
    for (const k of l) {
      delete state.names[k];
      delete state.zones[k];
      if (state.zt) delete state.zt[k];
      if (state.ord) delete state.ord[k];
    }
    const gone = v =>
      l.includes(String(v[1]).split('~')[0]) ||
      (v[0] == 'item' && !state.items.some(i => i.id == v[1])) ||
      (/^i/.test(v[1]) && v[0] == 'note' && !state.items.some(i => 'i' + i.id == String(v[1]).split('~')[0]));
    state.back = state.back.filter(v => !gone(v));
    state.view = ['hub', c + (allPlaces(c).some(k => state.names[k].arch) ? 'a' : '')];
    if (l.includes(session.tasksFilter.p)) session.tasksFilter.p = null;
    if (l.includes(session.notesFilter.p)) session.notesFilter.p = null;
    session.message = l.join(', ') + (l.length > 1 ? ' supprimés' : ' supprimé');
  },
  harch() {
    const l = [...selectedPlaces];
    selectedPlaces.clear();
    if (l.length == 1) return actions.arch(l[0]);
    saveUndoPoint();
    for (const k of l) state.names[k].arch = state.today;
    session.message = l.length + (l[0][0] == 'B' ? ' archivées' : ' archivés') + ', avec leurs tâches';
  },
  hmerge() {
    const [a, ...l] = [...selectedPlaces].sort();
    selectedPlaces.clear();
    saveUndoPoint();
    for (const x of [...state.items, ...state.meets]) if (l.includes(x.place)) x.place = a;
    for (const k of l) state.names[k].arch = state.today;
    session.message = `${l.join(', ')} dans ${a}, notes libres gardées dans Archives`;
  },
  arch(k) {
    if (state.items.some(i => i.place == k && !i.done))
      session.popup = {
        t: 'arch',
        k,
      };
    else {
      saveUndoPoint();
      state.names[k].arch = state.today;
      if (state.view[0] != 'hub') state.view = ['books', ''];
    }
  },
  archgo(to) {
    saveUndoPoint();
    if (to) for (const i of state.items) if (i.place == session.popup.k && !i.done) i.place = to;
    state.names[session.popup.k].arch = state.today;
    session.popup = null;
    if (state.view[0] != 'hub') state.view = ['books', ''];
  },
  unarch(k) {
    saveUndoPoint();
    state.names[k].arch = null;
    actions.go(k[0] == 'P' ? 'proj' : 'bl', k);
  },
};
