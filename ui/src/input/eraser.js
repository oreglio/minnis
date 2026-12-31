import { actions } from '../actions/registry.js';
import { boundsOf, inkInNotebook, inkOf } from '../ink/strokes.js';
import { cancelHold } from './long-press.js';
import { SVG_NS, toZonePoint } from './svg.js';
import { isNearStroke } from '../lib/geometry.js';
import { native, root } from '../platform/env.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';

export const eraseTo = (c, x, y) => {
  const [a, b] = c.at || [x, y],
    n = Math.ceil(Math.hypot(x - a, y - b) / 5) || 1;
  for (let i = 1; i <= n; i++)
    (c.es ? eraseFromList : eraseFromZone)(c.es ? c : c.k, a + ((x - a) * i) / n, b + ((y - b) * i) / n);
  c.at = [x, y];
};
export const isUnderPoint = (e, x, y) => {
  if (!e.t) return isNearStroke(e.p, x, y);
  const b = boundsOf([e]);
  return x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3];
};
// Pen button (or eraser end) held: we erase, wherever it was written, without changing tool
export const isErasing = e => !!(e.buttons & 34) || (e.pointerType == 'pen' && !!native?.rubbing());
export const eraseFromList = (c, x, y) => {
  for (let i = c.es.length; i--;)
    if (isUnderPoint(c.es[i], x, y)) {
      c.es.splice(i, 1);
      c.ns.splice(i, 1)[0]?.style.setProperty('display', 'none');
    }
};
export const startErase = (e, point = e) => {
  const go = (z, es, fin, ns) => {
    e.preventDefault();
    cancelHold();
    clearTimeout(session.flushTimer);
    session.eraseNotice = null;
    session.message = '';
    z.setPointerCapture(e.pointerId);
    session.stroke = {
      z,
      es: [...es],
      ns: ns || [...z.querySelectorAll('.ink,.hw')],
      was: es.length,
      fin,
      g: 1,
      tool: 'rub',
      id: e.pointerId,
    };
    eraseTo(session.stroke, ...toZonePoint(z, point));
    return true;
  };
  const w = e.target.closest('svg.zone');
  if (w?.dataset.name && session.popup)
    return go(w, session.popup.e, l => {
      session.popup.e = l;
    });
  if (w?.dataset.new) {
    const k = [...root.querySelectorAll('svg[data-new]')].indexOf(w),
      d = session.drafts[k];
    return go(w, d?.e || [], l => {
      if (!d) return;
      if (l.length) {
        d.e = l;
        d.k = [...l];
      } else delete session.drafts[k];
    });
  }
  const month = w?.dataset.month,
    ik = e.target.closest('.col .row')?.querySelector('.ik'),
    tw = ik?.querySelector('.tw');
  let z = month ? w : ik?.querySelector('svg');
  if ((!z && !tw) || session.moveMode || session.popup || session.lassoDraft) return false;
  const a = (ik?.closest('.row').querySelector(':scope>button')?.dataset.a || '').split('|'),
    v = (ik?.dataset.a || '').split('|'),
    it = a[0] == 'chk' || a[0] == 'xchk',
    b = a[0] == 'xchk' ? a[1] : state.book,
    x = notebookData(b),
    id = month ? x.meets.find(m => m.month && m.d == month)?.id : it ? a.at(-1) : v[1] == 'meet' ? v[2] : 0,
    o = id && (it ? x.items : x.meets).find(o => o.id == id);
  if (state.books.find(q => q.id == b).arch) return false;
  if (!o) return month ? go(w, [], () => {}) : false;
  // Typed title: it is text, not a drawing. An invisible zone on top receives the eraser, for the time of the
  // gesture
  if (!z) {
    const l = o.src ? inkInNotebook(x, o) : o.e || [];
    if (l.length != 1 || !l[0].t || (o.tv && o.tx)) return false;
    const r = tw.getBoundingClientRect(),
      B = boundsOf(l);
    z = document.createElementNS(SVG_NS, 'svg');
    z.setAttribute('viewBox', B.join(' '));
    z.setAttribute('preserveAspectRatio', 'none');
    z.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;max-width:none`;
    ik.append(z);
  }
  // Ink read from the notes of a meeting: it is erased there, otherwise we would damage the notes without
  // seeing it
  if (o.src && b == state.book && inkOf(o) != o.e)
    return go(z, [], () => {
      session.eraseNotice = {
        t: x.meets.some(m => m.id == o.src.z)
          ? 'Écrite dans les notes de la réunion : gomme-la là-bas'
          : 'Écrite dans tes notes : gomme-la là-bas',
      };
    });
  return go(
    z,
    o.e || [],
    (l, n) => {
      if (l.length == n) return;
      if (l.length) {
        saveUndoPoint();
        o.e = l;
        session.eraseNotice = {
          t: 'Gommé',
          u: 1,
        };
        return;
      }
      if (
        it
          ? (x.zones['i' + id] || []).length || o.links?.length
          : (x.zones[id] || []).length || x.items.some(i => i.src?.z == id)
      ) {
        session.eraseNotice = {
          t: 'Elle a des notes : pour la supprimer, touche Déplacer',
        };
        return;
      }
      actions.rm(it ? 'i' : 'm', b, id);
      session.eraseNotice = {
        t: 'Ligne supprimée',
        u: 1,
      };
    },
    tw ? [tw] : null,
  );
};
export const eraseFromZone = (k, x, y) => {
  const l = state.zones[k] || [],
    n = l.filter(e => !isUnderPoint(e, x, y));
  if (n.length < l.length) {
    for (const e of l)
      if (!n.includes(e)) {
        for (const i of state.items.flatMap(i => [i, ...(i.links || [])]))
          if (i.src?.z == k && i.src.ids.includes(e.i)) i.e = inkOf(i);
        root.querySelector(`[data-z="${k}"] [data-e="${e.i}"]`)?.style.setProperty('display', 'none');
      }
    state.zones[k] = n;
  }
};
