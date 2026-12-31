import { actions } from './registry.js';
import { MAX_PAGES, PAGE_HEIGHT, inkBottom, pageCount } from '../ink/zones.js';
import { flushDrafts } from '../input/drafts.js';
import { addDays } from '../lib/dates.js';
import { native } from '../platform/env.js';
import { saveUndoPoint } from '../state/history.js';
import { createDemoState } from '../state/schema.js';
import { session } from '../state/session.js';
import { fillMissingFields, replaceState, state } from '../state/store.js';
import { appliedOperations, applyOperation } from '../sync/operations.js';
import { lateTasks } from '../tasks/queries.js';

export const navigationActions = {
  calrail() {
    session.calendarWide = !session.calendarWide;
  },
  calzoom(step) {
    session.calendarZoom = Math.max(100, Math.min(200, step ? session.calendarZoom + Number(step) : 100));
  },
  go(n, a) {
    if (n == 'list') n = 'day';
    flushDrafts();
    if (!['item', 'meet', 'note'].includes(n)) session.showWholeDay = false;
    if (n == 'hab' && state.view[0] != 'hab') session.habitPage = 0;
    session.habitSelection =
      n == 'hab' && state.view[0] == 'hab' && session.habitSelection ? new Set() : null;
    if (n == 'meets')
      session.meetingsFilter = {
        f: 'all',
        p: null,
        n: 0,
      };
    if (n == 'all')
      session.tasksFilter = {
        f: 'open',
        p: null,
        g: 'date',
        n: 0,
      };
    if (n == 'day' && a == state.today) session.recenter = true;
    session.lassoDraft = session.popup = null;
    session.triage = {};
    if (n != 'item') session.pickedTasks.clear();
    if (n != 'note') state.tool = 'pen';
    state.back.push(state.view);
    if (state.back.length > 20) state.back.shift();
    state.view = [n, n == 'item' ? +a : a];
  },
  npage(k, p) {
    state.view = ['note', k + '~' + p];
  },
  addp(k) {
    const n = pageCount(k) + 1;
    if (n > MAX_PAGES) return;
    saveUndoPoint();
    (state.zp ??= {})[k] = n;
    actions.npage(k, n);
  },
  delp(k) {
    const n = pageCount(k) - 1;
    if (n < 1 || inkBottom(k) > n * PAGE_HEIGHT) return;
    saveUndoPoint();
    (state.zp ??= {})[k] = n;
    actions.npage(k, Math.min(n, +state.view[1].split('~')[1]));
  },
  back() {
    state.tool = 'pen';
    state.view = state.back.pop() || ['day', state.today];
  },
  popx() {
    session.popup = null;
  },
  far(b, z) {
    actions.open(b);
    state.view = ['meet', z];
  },
  nts(k) {
    actions.go('notes', '');
    session.notesFilter = {
      f: k,
      p: null,
      n: 0,
    };
  },
  jump(b, n, a) {
    const v = state.view;
    if (b != state.book) {
      actions.open(b);
      state.view = v;
    }
    actions.go(n, a);
  },
  allnow() {
    session.showAllNow = true;
  },
  dallon() {
    session.showWholeDay = true;
    session.listPages.d = 0;
  },
  dalloff() {
    session.showWholeDay = false;
  },
  cutp(k, p) {
    session.listPages[k] = +p;
  },
  pnotes(k) {
    actions.go('notes', '');
    session.notesFilter = {
      f: 'all',
      p: k,
      n: 0,
    };
  },
  next() {
    session.recenter = true;
    flushDrafts();
    saveUndoPoint();
    state.today = addDays(state.today, 1);
    state.view = lateTasks().length ? ['day', state.today] : ['home', ''];
  },
  undo() {
    session.moveCount--;
    session.moveMessage = '';
    session.movePicks.clear();
    clearTimeout(session.flushTimer);
    session.drafts = {};
    session.lassoDraft = session.popup = session.habitSelection = null;
    session.pickedTasks.clear();
    if (session.history.length) {
      const { today, n } = state;
      replaceState(session.history.pop());
      if (native) state.today = today;
      // A number is never used twice: the phone may still be talking about the old line
      state.n = Math.max(state.n, n);
      for (const o of appliedOperations) applyOperation(o);
    }
  },
  reset() {
    saveUndoPoint();
    const b = state;
    replaceState(createDemoState());
    state.names = state.books = undefined;
    fillMissingFields();
    state.bg = b.bg;
    state.rh = b.rh;
    state.side = b.side;
  },
  full() {
    const f = document.documentElement.classList.toggle('full');
    try {
      f
        ? document.documentElement.requestFullscreen?.()?.catch?.(() => {})
        : document.fullscreenElement && document.exitFullscreen();
    } catch {}
  },
};
