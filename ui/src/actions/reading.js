import { actions } from './registry.js';
import { habitPanel } from '../habits/habits.js';
import { inkOf, readTextOf, signatureOf } from '../ink/strokes.js';
import { native } from '../platform/env.js';
import { readNext, showAsText } from '../reading/convert.js';
import { readWithClaude } from '../reading/demo-reader.js';
import { findReadable, updateReadable } from '../reading/readable.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';

export const readingActions = {
  txm(id) {
    const i = findReadable(id);
    if (!i) return;
    if (readTextOf(i)) {
      saveUndoPoint();
      updateReadable(state, i, {
        tv: 0,
      });
      return;
    }
    actions.txgo([i]);
  },
  txb() {
    const l = state.items.filter(i => session.pickedTasks.has(i.id));
    if (l.every(readTextOf)) {
      saveUndoPoint();
      for (const i of l) i.tv = 0;
      return;
    }
    actions.txgo(l);
  },
  txgo(l) {
    saveUndoPoint();
    const r = showAsText(l);
    if (r.wait.length) {
      if (native?.reader() != 'ready') {
        session.popup = {
          t: 'txn',
        };
        session.readingError = '';
        return;
      }
      session.wantedReading = {
        b: state.book,
        l: new Set(r.wait),
      };
      readNext();
    } else if (r.none)
      session.popup = {
        t: 'txn',
        none: 1,
      };
  },
  txd() {
    session.readingError = '';
    session.popup = null;
    native.getReader();
  },
  txe(id) {
    const i = findReadable(id);
    if (i)
      session.popup = {
        t: 'txe',
        id: i.id,
        v: readTextOf(i),
      };
  },
  txs() {
    const i = findReadable(session.popup.id),
      h = state.hab?.[session.popup.id] && session.popup.id,
      v = session.popup.v.replace(/\s+/g, ' ').trim();
    if (i && v) {
      saveUndoPoint();
      updateReadable(state, i, {
        tx: {
          s: signatureOf(inkOf(i)),
          t: v.slice(0, 300),
        },
        tv: 1,
      });
    }
    session.popup = h ? habitPanel(h) : null;
  },
  hbtx() {
    const l = [...(session.habitSelection || [])].map(k => state.hab[k]).filter(Boolean);
    if (!l.length) return;
    if (l.every(readTextOf)) {
      saveUndoPoint();
      for (const h of l)
        updateReadable(state, h, {
          tv: 0,
        });
      return;
    }
    actions.txgo(l);
  },
  read() {
    readWithClaude();
  },
  rdget() {
    session.readingError = '';
    native.getReader();
  },
  rdgo() {
    session.readingError = '';
    readNext();
  },
};
