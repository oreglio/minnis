import { actions } from './registry.js';
import { flushDrafts } from '../input/drafts.js';
import { isRealDate, mondayOf, periodEnd } from '../lib/dates.js';
import { hasDates } from '../notebooks/places.js';
import { isWeekTitle } from '../notebooks/weeks.js';
import { remote } from '../platform/env.js';
import { saveUndoPoint } from '../state/history.js';
import { NOTEBOOK_FIELDS } from '../state/schema.js';
import { session } from '../state/session.js';
import { currentNotebook, notebookData, state } from '../state/store.js';

export const notebooksActions = {
  dup(k) {
    session.popup = {
      t: 'dup',
      k,
    };
  },
  bks() {
    session.popup = {
      t: 'bks',
    };
  },
  bkgo(id) {
    const view = state.view;
    session.popup = null;
    if (id == state.book) return;
    actions.open(id);
    if (view[0] == 'home') state.view = ['home', ''];
    if (view[0] == 'cal') state.view = view;
  },
  open(id) {
    if (state.books.find(b => b.id == id)?.pend) return;
    flushDrafts();
    session.inboxChoice.b = null;
    session.lassoDraft = session.popup = session.habitSelection = null;
    session.pickedTasks.clear();
    session.tasksFilter = {
      f: 'open',
      p: null,
      g: 'date',
      n: 0,
    };
    session.notesFilter = {
      f: 'all',
      p: null,
      n: 0,
    };
    session.meetingsFilter = {
      f: 'all',
      p: null,
      n: 0,
    };
    if (id != state.book) {
      state.shelf[state.book] = Object.fromEntries(NOTEBOOK_FIELDS.map(k => [k, state[k] || {}]));
      state.ocr = {};
      state.ln = {};
      state.zp = {};
      state.ord = {};
      state.hab = {};
      Object.assign(state, state.shelf[id]);
      delete state.shelf[id];
      state.book = id;
    }
    remote?.rememberNotebook(id);
    state.back = [];
    state.view = ['day', state.today];
    session.recenter = true;
  },
  barch(id) {
    saveUndoPoint();
    const b = state.books.find(x => x.id == id);
    b.arch = b.arch ? null : state.today;
    if (b.arch && id == state.book) {
      actions.open(state.books.find(x => !x.arch).id);
      state.view = ['books', ''];
    }
  },
  newbook(n, src, how) {
    const id = 'c' + ++state.n,
      old = state.books.find(b => b.id == src);
    let to = {
      items: [],
      meets: [],
      zones: {},
      zt: {},
      names: {
        B01: {
          t: 'À trier',
        },
      },
      ocr: {},
    };
    if (how == 'D') {
      to = Object.fromEntries(NOTEBOOK_FIELDS.map(k => [k, notebookData(src)[k] || {}]));
      to.meets = to.meets.map(({ ev, ...m }) => m);
    } else if (how == 'E')
      to.names = Object.fromEntries(
        Object.entries(notebookData(src).names).filter(([k, v]) => !v.arch && !isWeekTitle(k)),
      );
    else if (src) {
      const f = {
        ...notebookData(src),
        id: src,
      };
      to.names = Object.fromEntries(
        Object.entries(f.names).filter(
          ([k, v]) => !v.arch && (!isWeekTitle(k) || k.slice(1) >= mondayOf(state.today)),
        ),
      );
      to.hab = Object.fromEntries(
        Object.entries(f.hab || {}).filter(([, h]) => !h.to || h.to >= state.today),
      );
      to.meets = f.meets.filter(m => m.d >= state.today);
      const keep = new Set(to.meets.map(m => m.id));
      for (const k in f.zones) if (keep.has(k) || to.names[k]) to.zones[k] = f.zones[k];
      for (const i of f.items) if (!i.done && !f.names[i.place]?.arch) actions.carry(i, f, to, keep);
    }
    state.shelf[id] = JSON.parse(JSON.stringify(to));
    state.books.push(
      how == 'D'
        ? {
            ...old,
            id,
            n,
            arch: null,
          }
        : {
            id,
            n,
          },
    );
    actions.open(id);
    if (how == 'D' || how == 'E') session.message = 'Copie ouverte, l’original n’a pas changé';
    else if (src) {
      old.arch = state.today;
      for (const c in state.ag || {}) if (state.ag[c] == src) state.ag[c] = id;
    }
  },
  bdate(w) {
    const b = currentNotebook();
    if (!hasDates(b)) (delete b.from, delete b.to);
    session.popup = {
      t: 'date',
      w,
      m: (isRealDate(b[w]) ? b[w] : state.today).slice(0, 8) + '01',
    };
  },
  bmon(m) {
    session.popup.m = m;
    session.popup.e = '';
  },
  bset(d) {
    const b = currentNotebook(),
      w = session.popup.w;
    if (w == 'to' && d < (b.from || state.today)) {
      session.popup.e = 'Choisis une date après le début';
      return;
    }
    saveUndoPoint();
    const n = currentNotebook();
    if (w == 'from') {
      // Changing the start keeps the same length
      const len = n.from ? [1, 3, 6, 12, 24].find(x => periodEnd(n.from, x) == n.to) : 12;
      n.from = d;
      if (len) n.to = periodEnd(d, len);
      else if (n.to < d) n.to = periodEnd(d, 12);
    } else {
      n.from ??= state.today;
      n.to = d;
    }
    session.popup = null;
    session.recenter = true;
  },
  blen(n) {
    saveUndoPoint();
    const b = currentNotebook();
    if (!hasDates(b)) b.from = state.today;
    b.to = periodEnd(b.from, +n);
    session.recenter = true;
  },
};
