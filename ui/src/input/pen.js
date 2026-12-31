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
  if (session.stroke && e.pointerId == session.stroke.id) endStroke();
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
  if (c.q) c.n.setAttribute('d', strokePath(c.p));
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
  (session.drafts[key] ??= {
    to: c.z.dataset.new,
    l: c.z.dataset.l,
    e: [],
  }).e.push(finishStroke(c));
  saveDrafts();
  if (c.z.dataset.new[0] != 'q') scheduleFlush();
};
export function listenForPen() {
  root.addEventListener('pointerdown', e => {
    if (remote) return;
    if (e.pointerType == 'pen') session.penSeen = !!(state.pen = 1);
    if (
      session.stroke ||
      (session.penSeen && e.pointerType == 'touch') ||
      (e.button > 0 && e.pointerType == 'mouse')
    )
      return;
    const g = isErasing(e);
    if (g && startErase(e)) return;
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
        p: [e.clientX, e.clientY],
        t: e.target,
      };
      return;
    }
    if (!g && e.target.closest('[data-a]')) return;
    const z = e.target.closest('svg.zone');
    if (!z || (currentNotebook().arch && !z.dataset.name && z.dataset.new != 'q||')) return;
    e.preventDefault();
    clearTimeout(session.flushTimer);
    z.setPointerCapture(e.pointerId);
    const k = z.dataset.z,
      tool = !k ? 'pen' : g ? 'rub' : k != 'cfg' ? state.tool : 'pen',
      p = toZonePoint(z, e);
    if (g) cancelHold();
    session.stroke = {
      z,
      k,
      tool,
      p,
      g,
      id: e.pointerId,
      q: native && e.pointerType == 'pen' && native.inking(),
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
      if (!session.stroke.q) n.setAttribute('d', strokePath(p));
    }
  });
  root.addEventListener('pointermove', e => {
    if (!session.stroke || e.pointerId != session.stroke.id) return;
    const l = e.getCoalescedEvents?.() || [];
    if (session.stroke.ls) return moveLasso(session.stroke, l.length ? l : [e]);
    for (const x of l.length ? l : [e]) {
      const q = toZonePoint(session.stroke.z, x);
      if (session.stroke.k) {
        const v = session.stroke.z.viewBox.baseVal;
        q[1] = Math.max(v.y + 1, Math.min(v.y + v.height - 1, q[1]));
      }
      if (session.stroke.tool == 'rub') eraseTo(session.stroke, ...q);
      else session.stroke.p.push(...q);
    }
    if (session.stroke.n && !session.stroke.q)
      session.stroke.n.setAttribute('d', strokePath(session.stroke.p));
  });
  // Eraser on a line: without this, the drag becomes a scroll and Android cuts the gesture after the first
  // letter.
  // Erased strokes are hidden, not removed: removing the one under the pen would cut the gesture too.
  for (const t of ['touchstart', 'touchmove'])
    root.addEventListener(
      t,
      e => {
        if (session.stroke?.g && e.cancelable) e.preventDefault();
      },
      {
        passive: false,
      },
    );
  root.addEventListener('pointerup', onPointerEnd);
  root.addEventListener('pointercancel', onPointerEnd);
}
