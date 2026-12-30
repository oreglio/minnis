import { actions } from './registry.js';
import { editHabit, pausedSince, setHabitDay, togglePause } from '../habits/habits.js';
import { remote } from '../platform/env.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { isDayView } from '../tasks/rows.js';

export const habitsActions = {
  hck(id, d) {
    if (d > state.today) return;
    if (remote) return remote.tickHabit(state.book, id, d);
    saveUndoPoint();
    setHabitDay(state, id, d, !state.hab[id].log[d]);
    if (state.hdn && d == state.today && isDayView() && state.hab[id].log[d])
      session.eraseNotice = {
        t: 'Faite, et masquée',
        u: 1,
      };
  },
  hbf(k) {
    state.hbf = k || '';
  },
  hbv(k) {
    state.hbv = k ? 1 : 0;
    state.hbt = k == 2 ? 1 : 0;
    session.popup = null;
  },
  hbp0() {
    session.popup = {
      t: 'hbv',
    };
  },
  hbto(id) {
    session.popup = {
      t: 'hbto',
      id,
    };
  },
  hball(v) {
    session.popup.all = !!v;
  },
  // Moving keeps the ticked days; copying starts from an empty grid, from today
  hbmv(b, how) {
    const to = state.shelf[b],
      l = session.popup.how
        ? [...session.habitSelection].filter(k => state.hab[k])
        : session.popup.all
          ? Object.keys(state.hab)
          : [session.popup.id];
    if (!to || state.books.find(x => x.id == b)?.arch) return;
    saveUndoPoint();
    const from = {
        ...state.hab,
      },
      add2 = {
        ...to.hab,
      };
    to.ocr ??= {};
    for (const k of l) {
      const h = from[k],
        { off: _, ...fresh } = h,
        // A duplicated notebook has the same numbers: taking this one would overwrite the habit already there
        n = how == 'm' && !add2[k] ? k : 'h' + ++state.n;
      add2[n] =
        how == 'm'
          ? { ...h, id: n }
          : {
              ...fresh,
              id: n,
              log: {},
              from: h.from > state.today ? h.from : state.today,
              to: h.to && h.to < state.today ? null : h.to,
            };
      if (state.ocr?.[k]) to.ocr[n] = state.ocr[k];
      if (how == 'm') delete from[k];
    }
    state.hab = from;
    to.hab = add2;
    session.popup = session.habitSelection = null;
    if (state.view[0] == 'habit' && !from[state.view[1].split('~')[0]]) actions.back();
    session.eraseNotice = {
      t: `${l.length} habitude${l.length > 1 ? 's' : ''} ${how == 'm' ? 'déplacée' : 'copiée'}${l.length > 1 ? 's' : ''}`,
      u: 1,
    };
  },
  hbp(n) {
    session.habitPage = +n;
  },
  hbe(id) {
    actions.go('habit', id);
  },
  // Other months: the same page, without adding anything to the way back
  hbmo(id, month) {
    state.view = ['habit', id + '~' + month];
  },
  hday(id, n) {
    const h = state.hab[id],
      k = h.days.includes(+n) ? h.days.filter(x => x != n) : [...h.days, +n].sort();
    if (!k.length) return;
    saveUndoPoint();
    editHabit(id, {
      days: k,
    });
  },
  hdays(id, l) {
    saveUndoPoint();
    editHabit(id, {
      days: [...l].map(Number),
    });
  },
  hto(id) {
    saveUndoPoint();
    editHabit(id, {
      to: null,
    });
  },
  hpz(id) {
    const h = state.hab[id];
    if (!h) return;
    saveUndoPoint();
    editHabit(id, { off: togglePause(h) });
    session.eraseNotice = { t: pausedSince(h) ? 'Habitude reprise' : 'Habitude en pause', u: 1 };
  },
  hbs() {
    session.habitSelection = session.habitSelection ? null : new Set();
  },
  hbk(id) {
    session.habitSelection.has(id) ? session.habitSelection.delete(id) : session.habitSelection.add(id);
  },
  hbno() {
    session.habitSelection.clear();
  },
  hbal(l) {
    session.habitSelection = new Set(l.split(','));
  },
  hbmp(how) {
    session.popup = {
      t: 'hbto',
      how,
    };
  },
  hbdm() {
    saveUndoPoint();
    const n = session.habitSelection.size;
    state.hab = Object.fromEntries(Object.entries(state.hab).filter(([k]) => !session.habitSelection.has(k)));
    session.habitSelection = null;
    session.eraseNotice = {
      t: `${n} habitude${n > 1 ? 's' : ''} supprimée${n > 1 ? 's' : ''}`,
      u: 1,
    };
  },
  hbdel(id) {
    saveUndoPoint();
    const { [id]: _, ...o } = state.hab;
    state.hab = o;
    session.popup = null;
    if (state.view[0] == 'habit') actions.back();
    session.eraseNotice = {
      t: 'Habitude supprimée',
      u: 1,
    };
  },
};
