import { setFocus, ultrafocusItems } from '../focus/focus.js';
import { autoReadFlag } from '../input/drafts.js';
import { addDays } from '../lib/dates.js';
import { notebookName } from '../notebooks/names.js';
import { startAutoReading } from '../reading/convert.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { newDates } from '../tasks/schedule.js';

export const inboxActions = {
  // Ultrafocus range en gardant : 'day', tâche d’aujourd’hui ; 'focus', en plus à la fin de la liste. Un seul Annuler défait tout.
  keepq(place = '') {
    if (state.view[0] == 'ult') {
      const note = state.inbox?.find(e => e.id == session.quickNoteKept);
      // Rien d’écrit : « Garder » referme, les deux autres le disent
      if (!note) {
        session.quickNote = place ? 'empty' : 0;
        return;
      }
      session.quickNotePlace = place;
      if (!place) return;
      state.inbox = state.inbox.filter(e => e != note);
      state.items.push({
        id: note.id,
        ...newDates('t', state.today),
        place: null,
        e: note.e,
        ...autoReadFlag(),
      });
      setTimeout(startAutoReading);
      if (place == 'focus') setFocus([...ultrafocusItems().map(i => String(i.id)), String(note.id)]);
      return;
    }
    session.message = session.quickNoteKept
      ? 'Gardé, à ranger quand tu veux'
      : 'Écris d’abord quelque chose dans le cadre';
    session.quickNoteKept = 0;
  },
  ipk(id) {
    id = +id;
    session.inboxPicks.has(id) ? session.inboxPicks.delete(id) : session.inboxPicks.add(id);
  },
  iv(k, v) {
    session.inboxChoice[k] = v || null;
    if (k == 'b') session.inboxChoice.place = null;
  },
  idel() {
    saveUndoPoint();
    const n = session.inboxPicks.size;
    state.inbox = state.inbox.filter(e => !session.inboxPicks.has(e.id));
    session.inboxPicks.clear();
    session.message = n > 1 ? n + ' supprimées' : 'Supprimée';
  },
  file() {
    saveUndoPoint();
    const x = notebookData(session.inboxChoice.b),
      l = state.inbox.filter(e => session.inboxPicks.has(e.id)),
      t = state.today,
      due =
        session.inboxChoice.due == 'x'
          ? null
          : session.inboxChoice.due.length > 2
            ? session.inboxChoice.due
            : addDays(t, +session.inboxChoice.due),
      place =
        session.inboxChoice.place ||
        (due
          ? null
          : Object.keys(x.names)
              .filter(k => k[0] == 'B' && !x.names[k].arch)
              .sort()[0] || null);
    for (const e of l) {
      const n = newDates(session.inboxChoice.k, due);
      n.c = e.d || n.c;
      if (session.inboxChoice.k == 'd') n.first ??= t;
      x.items.push({
        id: e.id,
        ...n,
        place,
        e: e.e,
        ...autoReadFlag(),
      });
      setTimeout(startAutoReading);
      const o = state.ocr?.['q' + e.id];
      if (o) (x.ocr ??= {})['x' + e.id] = o;
    }
    state.inbox = state.inbox.filter(e => !session.inboxPicks.has(e.id));
    session.inboxPicks.clear();
    const b = state.books.find(b => b.id == session.inboxChoice.b);
    session.message = `${l.length > 1 ? l.length + ' rangées' : 'Rangée'} dans ${notebookName(b, 9)}${place ? ', ' + place : ''}`;
  },
};
