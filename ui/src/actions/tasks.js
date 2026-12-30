import { actions } from './registry.js';
import { editHabit, habitPanel } from '../habits/habits.js';
import { addDays, mondayOf } from '../lib/dates.js';
import { activePlaces } from '../notebooks/places.js';
import { remote } from '../platform/env.js';
import { shortDate } from '../state/date-labels.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { isVisible, lateTasks, openPlaceTasks } from '../tasks/queries.js';
import { isDayView } from '../tasks/rows.js';
import { newDates, schedule, setDone, unschedule } from '../tasks/schedule.js';
import { goTo } from '../ui/components.js';

export const tasksActions = {
  kind(id) {
    session.popup = {
      t: 'kind',
      id: +id,
    };
  },
  kset(id, k) {
    const i = state.items.find(x => x.id == id),
      n = state.today;
    session.popup = null;
    if (i.k == k) return;
    saveUndoPoint();
    i.k = k;
    // A decision or a note always has a day, otherwise it cannot be found again
    if (k != 't') {
      i.first = n;
      delete i.w;
      if (!(i.due > n)) i.due = n;
    }
    session.eraseNotice = {
      t: `Rangée dans ${
        {
          t: 'À faire',
          d: 'Décisions',
          n: 'Notes',
        }[k]
      }, ${i.due > n ? shortDate(i.due) : i.due ? 'aujourd’hui' : 'sans date'}`,
      u: 1,
      v: i.due ? goTo('day', i.due > n ? i.due : n) : goTo('all', ''),
    };
  },
  when(id) {
    actions.dpick('item', id);
  },
  dpick(w, id) {
    const d =
      w == 'item'
        ? state.items.find(i => i.id == id).due
        : w == 'hf'
          ? state.hab[id].from
          : w == 'ht'
            ? state.hab[id].to
            : w == 'meet'
              ? state.meets.find(m => m.id == id).d
              : w == 'opt'
                ? session.lassoDraft.due
                : w == 'mv' && !session.movePicks.size && state.view[0] == 'day'
                  ? state.view[1]
                  : '';
    session.popup = {
      t: 'day',
      w,
      id: w == 'item' ? +id : id,
      m:
        (d && d[0] != 'W' && (d > state.today || ['meet', 'mv', 'hf', 'ht'].includes(w))
          ? d
          : state.today
        ).slice(0, 8) + '01',
    };
  },
  dset(d) {
    const { w, id } = session.popup;
    if (w == 'hf' || w == 'ht') {
      saveUndoPoint();
      const h = state.hab[id],
        o = {
          [w == 'hf' ? 'from' : 'to']: d,
        };
      if (w == 'hf' && h.to && h.to < d) o.to = null;
      if (w == 'ht' && d < h.from) o.from = d;
      editHabit(id, o);
      session.popup = habitPanel(id);
      return;
    }
    if (w == 'item') return actions.setd(id, d);
    session.popup = null;
    if (w == 'mv')
      session.movePicks.size
        ? d[0] == 'W'
          ? actions.mvto('week', d.slice(1))
          : actions.mvto('day', d)
        : actions.go('day', d);
    else if (w == 'opt') session.lassoDraft.due = d;
    else if (w == 'iv') session.inboxChoice.due = d;
    else if (w == 'bulk') actions.bulk('on', d);
    else {
      saveUndoPoint();
      Object.assign(
        state.meets.find(m => m.id == id),
        {
          d,
          own: 1,
        },
      );
    }
  },
  rep(id) {
    session.popup = {
      t: 'rep',
      id,
    };
  },
  rset(id, k) {
    saveUndoPoint();
    if (id[0] == 'm') {
      session.popup = null;
      for (let m = state.meets.find(x => x.id == id), a = m.rep?.a || m.d, n = 0; m && n < 999; n++) {
        m.rep = k
          ? {
              k,
              a,
            }
          : null;
        m.s ??= m.d;
        m = m.nx && state.meets.find(x => x.id == m.nx);
      }
      return;
    }
    const i = state.items.find(x => x.id == id);
    if (k && !i.due) {
      const o = i.w;
      schedule(i, state.today);
      if (!o) i.first = state.today;
    }
    i.rep = k
      ? {
          k,
          a: i.due,
        }
      : null;
    session.popup = null;
  },
  setd(id, d) {
    actions.set(id, 'due', d || '');
    session.popup = null;
  },
  chk(id) {
    if (remote) return remote.tickTask(state.book, +id);
    saveUndoPoint();
    const i = state.items.find(x => x.id == id);
    setDone(state, i, !i.done);
    if (i.done && i.k == 't' && (isDayView() || state.view[0] == 'all') && !isVisible(i))
      session.eraseNotice = {
        t: 'Faite, et masquée',
        u: 1,
      };
  },
  hdn() {
    state.hdn = !state.hdn;
    remote?.rememberDoneHidden(state.hdn);
  },
  plan(id) {
    saveUndoPoint();
    const i = state.items.find(x => x.id == id);
    const o = i.w;
    schedule(i, state.today);
    if (!o) i.first = state.today;
    session.message = 'Mise à aujourd’hui';
  },
  set(id, k, v) {
    saveUndoPoint();
    const i = state.items.find(x => x.id == id);
    if (k == 'due') {
      if (i.done && v) setDone(state, i, 0);
      schedule(i, v);
    } else {
      i[k] = v || null;
      if (k == 'pri') i.pt = Date.now();
    }
  },
  del(id) {
    saveUndoPoint();
    actions.rmi(state, +id);
    actions.back();
  },
  opt(k, v) {
    session.lassoDraft[k] = v || null;
  },
  pickt() {
    session.popup = {
      t: 'task',
      n: 0,
    };
  },
  taskn(n) {
    session.popup.n = +n;
  },
  attach(id) {
    saveUndoPoint();
    const i = state.items.find(x => x.id == id);
    (i.links ??= []).push({
      src: session.lassoDraft.src,
      e: session.lassoDraft.e,
    });
    session.lassoDraft = session.popup = null;
    state.tool = 'pen';
    session.message = '';
    state.back.push(state.view);
    state.view = ['item', +id];
  },
  xchk(b, id) {
    if (remote) return remote.tickTask(b, +id);
    saveUndoPoint();
    const x = notebookData(b),
      i = x.items.find(x => x.id == id);
    setDone(x, i, !i.done);
    if (i.done && state.hdn)
      session.eraseNotice = {
        t: 'Faite, et masquée',
        u: 1,
      };
  },
  unplan(id) {
    saveUndoPoint();
    schedule(
      state.items.find(x => x.id == id),
      '',
    );
    session.message = 'Déplanifiée, de retour dans la liste';
  },
  unall(k) {
    saveUndoPoint();
    const l = state.items.filter(i => i.place == k && i.k == 't' && !i.done && (i.due || i.w));
    for (const i of l) schedule(i, '');
    session.message = l.length + ' déplanifiées, de retour dans la liste';
  },
  piocher() {
    actions.go('all', '');
    session.tasksFilter = {
      f: 'none',
      p: null,
      g: 'place',
      n: 0,
    };
  },
  keepall() {
    saveUndoPoint();
    for (const i of lateTasks()) schedule(i, state.today);
  },
  tri(id, v) {
    session.triage[id] = v;
  },
  triall(v) {
    for (const i of openPlaceTasks()) if (!i.done && i.due && i.due <= state.today) session.triage[i.id] = v;
  },
  trigo(ids) {
    saveUndoPoint();
    const w = [];
    for (const id of ids.split(',')) {
      const i = state.items.find(x => x.id == id),
        v = session.triage[id] || '0';
      if (v == 'ok') setDone(state, i, 1);
      else if (v == 'x') {
        unschedule(i);
        w.push(i.place);
      } else {
        const q = v == '7' ? addDays(mondayOf(state.today), 7) : addDays(state.today, +v);
        schedule(i, q);
      }
    }
    session.triage = {};
    if (w.length)
      session.message = `${w.length} sans date, à retrouver dans ${[...new Set(w)].sort().join(', ')}`;
    state.view = ['day', state.today];
  },
  cancel() {
    session.lassoDraft = null;
  },
  make() {
    saveUndoPoint();
    const o = {
      ...session.lassoDraft,
      id: ++state.n,
      ...newDates(session.lassoDraft.k, session.lassoDraft.due),
    };
    if (o.k == 'd') o.first = state.today;
    // Without a date or a place it would be in no list
    if (!o.due && !o.w) o.place ??= activePlaces('B')[0] || null;
    state.items.push(o);
    session.lassoDraft = null;
    state.tool = 'pen';
    // A meeting lists what came out of it; other notes say it
    if (!state.meets.some(m => m.id == o.src.z))
      session.eraseNotice = {
        t: { t: 'Tâche créée', d: 'Décision créée', n: 'Note créée' }[o.k],
        v: goTo('item', o.id),
        u: 1,
      };
  },
};
