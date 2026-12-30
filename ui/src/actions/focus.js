import { actions } from './registry.js';
import {
  paintQuickNote,
  setFocus,
  setUltrafocusOrder,
  ultrafocusItems,
  ultrafocusOrder,
} from '../focus/focus.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';

export const focusActions = {
  ulnow(id) {
    const u = ultrafocusOrder(),
      i = u.find(x => x.id == id);
    if (i) setUltrafocusOrder([i, ...u.filter(x => x != i)]);
  },
  ulup(id) {
    const u = ultrafocusOrder(),
      k = u.findIndex(x => x.id == id);
    if (k < 1) return;
    [u[k - 1], u[k]] = [u[k], u[k - 1]];
    setUltrafocusOrder(u);
  },
  ulq() {
    if (session.quickNote) {
      session.quickNote = 0;
      return;
    }
    session.quickNote = 'open';
    session.quickNoteKept = 0;
    state.tool = 'pen';
  },
  // Une ligne du focus est une tâche du jour : l’œil allume la date, éteindre la date éteint l’œil
  ulto(k) {
    const to = session.quickNoteTo;
    session.quickNoteTo = k == 'focus' ? (to == 'focus' ? 'day' : 'focus') : to ? '' : 'day';
    paintQuickNote();
  },
  ulgo() {
    session.quickNote = session.quickNoteKept = 0;
    session.quickNoteTo = '';
    session.choosingFocus = false;
    actions.go('ult', '');
  },
  foc() {
    session.choosingFocus = true;
    state.tool = 'pen';
  },
  foe() {
    session.choosingFocus = false;
  },
  fox() {
    state.fo = null;
    session.choosingFocus = false;
  },
  fot(id) {
    // Dans l’ordre d’Ultrafocus : choisir une ligne de plus ne le défait pas
    const l = ultrafocusItems()
      .filter(i => !i.done)
      .map(i => String(i.id));
    setFocus(l.includes(id) ? l.filter(x => x != id) : [...l, id]);
  },
  fopk() {
    setFocus([...session.movePicks].map(q => q.split('|')[2]));
    session.moveMode = false;
    session.movePicks.clear();
    state.tool = 'pen';
  },
};
