import { setFocus, ultrafocusItems } from '../focus/focus.js';
import { boundsOf, orderStrokes } from '../ink/strokes.js';
import { extraLines } from '../ink/zones.js';
import { native } from '../platform/env.js';
import { startAutoReading } from '../reading/convert.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { recoveredDrafts, save, state } from '../state/store.js';
import { newDates } from '../tasks/schedule.js';
import { render } from '../ui/refresh.js';

export const autoReadFlag = () =>
  native && state.aa
    ? {
        av: 1,
      }
    : {};
export const flushDrafts = () => {
  clearTimeout(session.flushTimer);
  const ks = Object.keys(session.drafts);
  if (!ks.length) return false;
  saveUndoPoint();
  for (const k of ks) {
    const { to, l } = session.drafts[k],
      e = orderStrokes(session.drafts[k].e, session.drafts[k].k),
      b = boundsOf(e);
    if (b[2] < 10 && b[3] < 10) continue;
    if (l && extraLines(l) > 0) state.ln[l]--;
    const [t, due, place] = to.split('|'),
      id = ++state.n;
    // Barre d’Ultrafocus : tâche du jour, et en plus à la fin de la liste si l’œil est allumé
    if (t == 'q' && state.view[0] == 'ult' && session.quickNoteTo) {
      state.items.push({ id, ...newDates('t', state.today), place: null, e, ...autoReadFlag() });
      if (session.quickNoteTo == 'focus') setFocus([...ultrafocusItems().map(i => String(i.id)), String(id)]);
      session.quickNoteKept = id;
    } else if (t == 'q') {
      (state.inbox ??= []).push({
        id,
        e,
        d: state.today,
        b: state.book,
      });
      session.quickNoteKept = id;
    } else if (t == 'h') {
      state.hab = {
        ...state.hab,
        ['h' + id]: {
          id: 'h' + id,
          e,
          days: [0, 1, 2, 3, 4, 5, 6],
          from: state.today,
          to: null,
          log: {},
          ...autoReadFlag(),
        },
      };
      session.popup = {
        t: 'hab',
        id: 'h' + id,
      };
    } else if (t == 'm')
      ((session.justAdded = 'm' + id),
        state.meets.push({
          id: 'm' + id,
          d: due,
          h: '',
          place: place || null,
          e,
        }));
    else
      ((session.justAdded = id),
        state.items.push({
          id,
          k: t == 'p' ? 't' : t,
          pri: t == 'p',
          ...(({ k: _, ...q }) => q)(newDates(t == 'p' ? 't' : t, due)),
          place: place || null,
          e,
          ...autoReadFlag(),
        }));
  }
  session.drafts = {};
  setTimeout(startAutoReading);
  return true;
};
export const scheduleFlush = () => {
  clearTimeout(session.flushTimer);
  if (Object.values(session.drafts).every(d => d.to[0] == 'q')) return;
  session.flushTimer = setTimeout(() => {
    if (!session.stroke && flushDrafts()) {
      session.eraseNotice = null;
      if (state.view[0] == 'all') session.message = 'Ajoutée';
      render();
    }
  }, 1300);
};
// L’app a été coupée avant que ces traits deviennent des lignes : ils le deviennent maintenant
export const recoverDrafts = () => {
  if (!recoveredDrafts.length) return;
  session.drafts = { ...recoveredDrafts };
  flushDrafts();
  session.history = [];
  session.popup = null;
  session.justAdded = session.quickNoteKept = 0;
};
export function keepDraftsOnExit() {
  // Une note rapide attend « Garder » ; quitter la page ou l’app la garde aussi
  addEventListener('pagehide', () => {
    if (flushDrafts()) save();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && flushDrafts()) render();
  });
}
