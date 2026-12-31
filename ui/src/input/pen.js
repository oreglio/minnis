import { strokePath } from '../ink/strokes.js';
import { PAGE_HEIGHT, inkBottom, pageCount } from '../ink/zones.js';
import { scheduleFlush } from './drafts.js';
import { eraseTo, isErasing, startErase } from './eraser.js';
import { endLasso, lassoInk, moveLasso } from './lasso.js';
import { cancelHold } from './long-press.js';
import { SVG_NS, toZonePoint } from './svg.js';
import { native, remote, root } from '../platform/env.js';
import { readTitleSoon } from '../reading/title.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { currentNotebook, save, saveDrafts, state } from '../state/store.js';
import { render } from '../ui/refresh.js';

export const onPointerEnd = e => {
  const c = session.stroke;
  if (!c || e.pointerId != c.id) return;
  // Stylus release coordinates can already be in the air. Keep the last contact, even a dot.
  if (e.type == 'pointerup' && e.pointerType != 'pen' && c.tool == 'pen' && c.z.isConnected) {
    const [x, y] = zonePoint(c, e);
    if (x != c.p.at(-2) || y != c.p.at(-1)) {
      c.p.push(x, y);
      c.n.setAttribute('d', strokePath(c.p));
    }
  }
  endStroke();
};
const zonePoint = (c, e) => {
  const q = toZonePoint(c.z, e),
    v = c.z.viewBox.baseVal;
  if (c.k) q[1] = Math.max(v.y + 1, Math.min(v.y + v.height - 1, q[1]));
  return q;
};
export const finishStroke = c => ({
  p: c.p.map(v => +v.toFixed(1)),
  ...(state.bold
    ? {
        b: 1,
      }
    : {}),
});
export const endStroke = () => {
  const c = session.stroke;
  session.stroke = null;
  if (c.ls) return endLasso(c);
  if (native) native.painted(false);
  if (c.z.dataset.name && !c.es) {
    session.popup?.e.push(finishStroke(c));
    readTitleSoon();
    return;
  }
  if (c.g) session.holdFired = true;
  if (c.es) {
    c.fin(c.es, c.was);
    readTitleSoon();
    saveDrafts();
    if (Object.keys(session.drafts).length) scheduleFlush();
    else render();
    return;
  }
  if (c.tool == 'rub') {
    save();
    render();
    return;
  }
  if (c.tool == 'lasso') {
    session.history.pop();
    c.n.remove();
    lassoInk(c.k, c.p);
    render();
    return;
  }
  const d = c.z.dataset.month;
  if (d) {
    if (c.mouse && c.p.length == 2) return c.n.remove();
    session.holdFired = true;
    saveUndoPoint();
    const entry = state.meets.find(m => m.month && m.d == d),
      stroke = finishStroke(c);
    if (entry) entry.e = [...entry.e, stroke];
    else state.meets.push({ id: 'm' + ++state.n, d, h: '', allDay: 1, month: 1, place: null, e: [stroke] });
    save();
    return;
  }
  if (c.k) {
    const o = {
      i: ++state.n,
      ...finishStroke(c),
    };
    c.n.dataset.e = o.i;
    state.zones[c.k] = [...(state.zones[c.k] || []), o];
    (state.zt ??= {})[c.k] = state.today;
    state.rec = [
      {
        b: state.book,
        k: c.k,
        p: state.view[0] == 'note' ? +state.view[1].split('~')[1] : 1,
      },
      ...(state.rec || []).filter(q => q.b != state.book || q.k != c.k),
    ].slice(0, 8);
    if (state.view[0] == 'note' && inkBottom(c.k) > (pageCount(c.k) - 1) * PAGE_HEIGHT)
      root.querySelector('[data-a^="delp|"]')?.remove();
    save();
    return;
  }
  const rows = [...root.querySelectorAll('svg[data-new]')],
    key = rows.indexOf(c.z);
  const draft = (session.drafts[key] ??= {
    to: c.z.dataset.new,
    l: c.z.dataset.l,
    e: [],
  });
  if (c.pen) draft.pen = 1;
  draft.e.push(finishStroke(c));
  saveDrafts();
  if (c.z.dataset.new[0] != 'q') scheduleFlush();
};
export function listenForPen() {
  let pendingPen = null;
  const start = (e, point = e) => {
    if (e.pointerType == 'pen') session.penSeen = !!(state.pen = 1);
    if (
      session.stroke ||
      (session.penSeen && e.pointerType == 'touch') ||
      (e.button > 0 && e.pointerType == 'mouse')
    )
      return;
    const g = isErasing(e);
    if (g && startErase(e, point)) return;
    if (
      !g &&
      state.tool == 'lasso' &&
      !session.popup &&
      !session.lassoDraft &&
      e.target.closest('.col') &&
      !e.target.closest('svg.zone[data-z]')
    ) {
      session.stroke = {
        ls: 1,
        id: e.pointerId,
        p: [point.clientX, point.clientY],
        t: e.target,
      };
      return;
    }
    const z = e.target.closest('svg.zone');
    if (z?.dataset.month && e.pointerType == 'touch') return;
    if (!g && !z?.dataset.month && e.target.closest('[data-a]')) return;
    if (!z || (currentNotebook().arch && !z.dataset.name && z.dataset.new != 'q||')) return;
    e.preventDefault();
    clearTimeout(session.flushTimer);
    z.setPointerCapture(e.pointerId);
    const k = z.dataset.z,
      tool = !k ? 'pen' : g ? 'rub' : k != 'cfg' ? state.tool : 'pen',
      p = toZonePoint(z, point);
    if (g) cancelHold();
    session.stroke = {
      z,
      k,
      tool,
      p,
      g,
      id: e.pointerId,
      mouse: e.pointerType == 'mouse',
      pen: e.pointerType == 'pen',
    };
    if (k) saveUndoPoint();
    if (tool == 'rub') eraseTo(session.stroke, ...p);
    else {
      const n = document.createElementNS(SVG_NS, 'path');
      n.setAttribute('class', state.bold && tool == 'pen' ? 'ink b' : 'ink');
      if (tool == 'lasso') {
        n.setAttribute('stroke-dasharray', '4 4');
        n.style.strokeWidth = 1;
      }
      z.append(n);
      session.stroke.n = n;
      // Fast ink is a preview, not proof that the tablet actually displayed this stroke.
      n.setAttribute('d', strokePath(p));
    }
  };
  root.addEventListener('pointerdown', e => {
    if (remote) return;
    if (e.pointerType == 'pen') {
      // A fresh down for the same pointer means its previous end was lost by the WebView.
      if (session.stroke?.id == e.pointerId) endStroke();
      pendingPen = null;
      // Some digitizers report down just before the first pressure sample.
      // Android normalizes a touching eraser to a tip. A barrel button alone is not contact.
      const contact = e.buttons & (native ? 33 : 35);
      if (!contact || !(e.pressure > 0)) {
        if (!session.stroke && e.target.closest('svg.zone')) {
          if (contact) pendingPen = e.pointerId;
          cancelHold();
          e.preventDefault();
          session.holdFired = true;
        }
        return;
      }
    }
    start(e);
  });
  root.addEventListener('pointermove', e => {
    if (e.pointerId != pendingPen && e.pointerId != session.stroke?.id) return;
    const l = e.getCoalescedEvents?.() || [];
    const samples = l.length ? l : [e];
    // A hover may retain pressure or a barrel button, but not tip contact. Never borrow
    // the latest button state for a historical sample that explicitly reported no buttons.
    const points =
      e.pointerType == 'pen'
        ? samples.filter(
            x => x.pressure > 0 && (x.buttons ?? e.buttons) & (!native && session.stroke?.g ? 35 : 33),
          )
        : samples;
    if (!points.length) return;
    if (e.pointerId == pendingPen) {
      pendingPen = null;
      start(e, points.shift());
      if (e.pointerId != session.stroke?.id || !points.length) return;
    }
    if (session.stroke.ls) return moveLasso(session.stroke, points);
    for (const x of points) {
      const q = zonePoint(session.stroke, x);
      if (session.stroke.tool == 'rub') eraseTo(session.stroke, ...q);
      else session.stroke.p.push(...q);
    }
    if (session.stroke.n) session.stroke.n.setAttribute('d', strokePath(session.stroke.p, session.stroke));
  });
  // Eraser on a line: without this, the drag becomes a scroll and Android cuts the gesture after the first
  // letter.
  // Erased strokes are hidden, not removed: removing the one under the pen would cut the gesture too.
  for (const t of ['touchstart', 'touchmove'])
    root.addEventListener(
      t,
      e => {
        if ((session.stroke?.g || session.stroke?.z?.dataset.month) && e.cancelable) e.preventDefault();
      },
      {
        passive: false,
      },
    );
  // A detached capture target sends lostpointercapture to the document, not the writing zone.
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    document.addEventListener(type, e => {
      if (e.pointerId == pendingPen) pendingPen = null;
      onPointerEnd(e);
    });
}
