import { focusItems, setFocus } from '../focus/focus.js';
import { boundsOf, strokePath } from '../ink/strokes.js';
import { flushDrafts } from './drafts.js';
import { cancelHold } from './long-press.js';
import { SVG_NS } from './svg.js';
import { isInsidePolygon } from '../lib/geometry.js';
import { root } from '../platform/env.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { rowIdentity } from '../tasks/rows.js';
import { render } from '../ui/refresh.js';

// Lasso sur l’encre d’une page : dans une réunion on en fait une tâche ou on gomme, ailleurs on gomme
export const lassoInk = (k, g) => {
  const b = boundsOf([
      {
        p: g,
      },
    ]),
    tap = b[2] < 14 && b[3] < 14,
    l = (state.zones[k] || []).filter(e => {
      const q = boundsOf([e]);
      if (tap) return g[0] > q[0] && g[0] < q[0] + q[2] && g[1] > q[1] && g[1] < q[1] + q[3];
      let n = 0,
        t = 0;
      if (e.t)
        for (let i = 1; i < 8; i++) {
          t++;
          n += isInsidePolygon(g, q[0] + (q[2] * i) / 8, q[1] + q[3] / 2);
        }
      else
        for (let i = 0; i < e.p.length; i += 2) {
          t++;
          n += isInsidePolygon(g, e.p[i], e.p[i + 1]);
        }
      return n >= t * 0.4;
    });
  if (!l.length || currentNotebook().arch) return false;
  const m = state.meets.find(m => m.id == k);
  if (m)
    session.lassoDraft = {
      k: 't',
      due: state.today,
      place: m.place || null,
      src: {
        z: k,
        ids: l.map(e => e.i),
      },
      e: l,
    };
  else {
    session.lassoed = {
      k,
      l,
    };
    session.eraseNotice = {
      t: l.length > 1 ? l.length + ' traits entourés' : '1 trait entouré',
      z: session.lassoed,
    };
  }
  return true;
};
// Lasso sur les lignes : il part de n’importe où dans la page ; sans bouger, c’est un toucher normal
export const moveLasso = (c, l) => {
  for (const e of l) c.p.push(e.clientX, e.clientY);
  if (!c.n) {
    if (Math.hypot(c.p.at(-2) - c.p[0], c.p.at(-1) - c.p[1]) < 14) return;
    cancelHold();
    const pg = root.querySelector('.pg');
    c.r = pg.getBoundingClientRect();
    c.s = document.createElementNS(SVG_NS, 'svg');
    c.s.setAttribute('class', 'ls');
    c.n = document.createElementNS(SVG_NS, 'path');
    c.s.append(c.n);
    pg.append(c.s);
    root.setPointerCapture?.(c.id);
  }
  c.n.setAttribute('d', strokePath(c.p.map((v, i) => v - (i % 2 ? c.r.top : c.r.left))));
};
export const endLasso = c => {
  const key = r => r.dataset.pk || rowIdentity(r.querySelector(':scope>button')?.dataset.a)?.join('|');
  c.s?.remove();
  if (!c.n) {
    const w = c.t.closest?.('.ik')?.closest('.row:not(.new):not(.all)'),
      k = !session.moveMode && w && !currentNotebook().arch && key(w);
    if (k) {
      session.holdFired = true;
      flushDrafts();
      session.moveMode = true;
      session.moveCount = 0;
      session.moveMessage = session.message = '';
      session.movePicks.clear();
      session.movePicks.add(k);
      render();
    }
    return;
  }
  session.holdFired = true;
  const rows = [...root.querySelectorAll('.col .row:not(.new)')].filter(w => {
      const v = w.querySelector('.ik :is(svg,.tw)');
      if (!v) return false;
      const q = v.getBoundingClientRect();
      let n = 0;
      for (let i = 1; i < 10; i++)
        n += isInsidePolygon(c.p, q.left + (q.width * i) / 10, q.top + q.height / 2);
      return n >= 4;
    }),
    ks = [];
  let hit = 0;
  if (session.choosingFocus && rows.some(w => w.dataset.fo)) {
    flushDrafts();
    setFocus([...focusItems().map(i => String(i.id)), ...rows.map(w => w.dataset.fo).filter(Boolean)]);
    state.tool = 'pen';
    render();
    return;
  }
  const z = root.querySelector('.col svg.zone[data-z]');
  let g = null;
  if (z) {
    const m = z.getScreenCTM().inverse();
    g = [];
    for (let i = 0; i < c.p.length; i += 2) {
      const q = new DOMPoint(c.p[i], c.p[i + 1]).matrixTransform(m);
      g.push(q.x, q.y);
    }
  }
  if (!currentNotebook().arch || state.view[0] == 'home')
    for (const w of rows) {
      const a = w.querySelector('.ik').dataset.a || '';
      if (a.startsWith('tog|')) (session.pickedTasks.add(+a.slice(4)), hit++);
      else if (a.startsWith('ipk|')) (session.inboxPicks.add(+a.slice(4)), hit++);
      else {
        const k = key(w);
        if (k) (ks.push(k), hit++);
      }
    }
  flushDrafts();
  session.message = '';
  session.eraseNotice = null;
  if (ks.length) {
    if (!session.moveMode) {
      session.moveMode = true;
      session.moveCount = 0;
      session.movePicks.clear();
    }
    session.moveMessage = '';
    for (const k of ks) session.movePicks.add(k);
  } else if (!hit && !(g && lassoInk(z.dataset.z, g)))
    session.eraseNotice = {
      t: 'Rien d’entouré : fais le tour des lignes',
    };
  render();
};
