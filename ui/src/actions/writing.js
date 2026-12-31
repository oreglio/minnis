import { editHabit, habitPanel } from '../habits/habits.js';
import { boundsOf, inkOf, orderStrokes, readTextOf, signatureOf } from '../ink/strokes.js';
import { native } from '../platform/env.js';
import { startAutoReading } from '../reading/convert.js';
import { readTitle, textFields, wantsText } from '../reading/title.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';

export const writingActions = {
  // Rewrite: a copy of the ink, cropped. Nothing changes before "Save".
  rew(id) {
    const i = state.hab?.[id] || state.items.find(x => x.id == id),
      l = inkOf(i),
      b = l.length ? boundsOf(l) : [0, 0, 0, 0],
      w = Math.max(320, b[2] + 60),
      h = Math.max(56, b[3] + 20),
      dx = 12 - b[0],
      dy = (h - b[3]) / 2 - b[1];
    session.popup = {
      t: 'rew',
      id: state.hab?.[id] ? id : +id,
      b: [Math.round(w), Math.round(h)],
      e: l.map(({ i: _, ...e }) =>
        e.t
          ? {
              ...e,
              x: e.x + dx,
              y: e.y + dy,
            }
          : {
              ...e,
              p: e.p.map((v, j) => +(v + (j % 2 ? dy : dx)).toFixed(1)),
            },
      ),
    };
    session.popup.k = [...session.popup.e];
    // The copy is moved into the window: what was read or corrected goes with it, until a stroke changes
    const known = readTextOf({ ...i, tv: 1 });
    if (known) session.popup.tx = { s: signatureOf(session.popup.e), t: known };
    session.popup.asText = !!readTextOf(i) || wantsText();
    readTitle();
  },
  // Written in a meeting: the meeting page does not change, the link stays (src without strokes)
  rewok() {
    if (!session.popup.e.length) return;
    saveUndoPoint();
    session.popup.e = orderStrokes(session.popup.e, session.popup.k);
    const text = { tx: undefined, tv: undefined, av: undefined, ...textFields(session.popup) };
    if (state.hab?.[session.popup.id]) {
      editHabit(session.popup.id, {
        e: session.popup.e,
        ...text,
      });
      setTimeout(startAutoReading);
      session.popup = habitPanel(session.popup.id);
      return;
    }
    const i = state.items.find(x => x.id == session.popup.id);
    i.e = session.popup.e;
    if (i.src)
      i.src = {
        ...i.src,
        ids: [],
      };
    Object.assign(i, text);
    setTimeout(startAutoReading);
    session.popup = null;
    session.eraseNotice = {
      t: 'Réécrite',
      u: 1,
    };
  },
  tool(t) {
    state.tool = t;
  },
  nib(v) {
    if (v == 'l') state.tool = state.tool == 'lasso' ? 'pen' : 'lasso';
    else if (v == 'a') {
      session.readingError = '';
      if (!native) {
        session.popup = {
          t: 'txn',
        };
        return;
      }
      state.aa = !state.aa;
      state.tool = 'pen';
      if (state.aa && native.reader() != 'ready')
        session.popup = {
          t: 'txn',
        };
      else
        session.eraseNotice = {
          t: state.aa ? 'Ce que tu écris passera en texte' : 'Ce que tu écris reste en écriture',
        };
    } else {
      state.tool = 'pen';
      state.bold = +v;
    }
  },
  erz() {
    const { k, l } = session.lassoDraft
      ? {
          k: session.lassoDraft.src.z,
          l: session.lassoDraft.e,
        }
      : session.lassoed;
    saveUndoPoint();
    for (const i of state.items.flatMap(i => [i, ...(i.links || [])]))
      if (i.src?.z == k && l.some(e => i.src.ids.includes(e.i))) i.e = inkOf(i);
    state.zones[k] = (state.zones[k] || []).filter(e => !l.includes(e));
    session.lassoDraft = session.lassoed = null;
    state.tool = 'pen';
    session.eraseNotice = {
      t: l.length > 1 ? l.length + ' traits gommés' : 'Gommé',
      u: 1,
    };
  },
};
