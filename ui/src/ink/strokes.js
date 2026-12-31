import { escapeHtml } from '../lib/text.js';
import {
  currentFont,
  currentSize,
  fontFamily,
  fontKey,
  isUppercaseFont,
  NORMAL_SIZE,
} from '../settings/fonts.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { render } from '../ui/refresh.js';

// Ink: an element is either a stroke {p:[x,y,…]} or demo handwriting {t,x,y,s}
// Typeface of typed text, and its size: Caveat is much smaller than the others at the same size
export let inkFont = 'Caveat';
export let inkScale = 1;
export let inkUppercase = false;
export const applyCase = t => (inkUppercase ? t.toUpperCase() : t);
export const measureContext = document.createElement('canvas').getContext('2d');
// The bounds of a finished stroke do not change. The length covers one that would still be going.
const extents = new WeakMap();
const extentOf = p => {
  const known = extents.get(p);
  if (known?.[4] == p.length) return known;
  const r = [1e9, 1e9, -1e9, -1e9, p.length];
  for (let i = 0; i < p.length; i += 2) {
    r[0] = Math.min(r[0], p[i]);
    r[1] = Math.min(r[1], p[i + 1]);
    r[2] = Math.max(r[2], p[i]);
    r[3] = Math.max(r[3], p[i + 1]);
  }
  extents.set(p, r);
  return r;
};
export const boundsOf = es => {
  let a = 1e9,
    b = 1e9,
    c = -1e9,
    d = -1e9;
  const g = (x, y) => {
    a = Math.min(a, x);
    b = Math.min(b, y);
    c = Math.max(c, x);
    d = Math.max(d, y);
  };
  for (const e of es)
    if (e.t) {
      measureContext.font = '500 ' + e.s * 4 * inkScale + 'px ' + inkFont + ',Caveat';
      g(e.x, e.y - e.s * 0.75);
      g(e.x + measureContext.measureText(applyCase(e.t)).width / 4, e.y + e.s * 0.3);
    } else {
      const r = extentOf(e.p);
      g(r[0], r[1]);
      g(r[2], r[3]);
    }
  return [a - 2, b - 2, c - a + 4, d - b + 4];
};
export const strokePath = (p, preview) => {
  // Append only new samples during a drag. Finished paths never depend on preview state.
  let d = preview?.path || 'M' + p[0] + ' ' + p[1];
  for (let i = preview?.drawn || 2; i < p.length; i++) d += (i == 2 ? 'L' : ' ') + p[i].toFixed(1);
  if (preview) {
    preview.path = d;
    preview.drawn = p.length;
  }
  return p.length > 2 ? d : d + 'l.1 0';
};
export const renderStroke = e =>
  e.t
    ? `<text class="hw" data-e="${e.i || ''}" x="${e.x}" y="${e.y}" font-size="${e.s * inkScale}">${escapeHtml(applyCase(e.t))}</text>`
    : `<path class="ink${e.b ? ' b' : ''}" data-e="${e.i || ''}" d="${strokePath(e.p)}"/>`;
// A note filed elsewhere reads the ink of its meeting: one source, several places
export const inkOf = o => {
  if (o.src) {
    const l = (state.zones[o.src.z] || []).filter(e => o.src.ids.includes(e.i));
    if (l.length) return l;
  }
  return o.e || [];
};
// A task can be shown as text: the reading is kept next to the ink, never in its place. If the ink changes,
// it comes back.
// A finished stroke does not change: its fingerprint, over all its points, is computed only once
const strokeHashes = new WeakMap();
const hashOf = y => {
  let h = strokeHashes.get(y);
  if (h === undefined) {
    h = 0;
    for (const v of y.p) h = (Math.imul(h, 31) + Math.round(v * 10)) | 0;
    strokeHashes.set(y, h);
  }
  return h;
};
export const signatureOf = l => {
  const ink = l.filter(y => !y.t);
  if (!ink.length) return '';
  let h = 0;
  for (const y of ink) h = (Math.imul(h, 33) + hashOf(y)) | 0;
  return (
    ink.map(y => y.p.length + '.' + Math.round(y.p[0]) + '.' + Math.round(y.p.at(-1))).join() +
    '#' +
    (h >>> 0).toString(36)
  );
};
// Readings from before 0.31 have no fingerprint after the "#": they are still valid
export const isSameInk = (saved, signature) =>
  saved === signature || (!!saved && !saved.includes('#') && saved === signature.split('#')[0]);
export const readTextOf = o => (o.tv && o.tx && isSameInk(o.tx.s, signatureOf(inkOf(o))) ? o.tx.t : '');
// A line from another notebook, or read outside its own: its ink resolved, and its text if there is one
export const resolveInk = (x, i) => ({
  e: inkInNotebook(x, i),
  tx: i.tx,
  tv: i.tv,
});
// A line typed on a keyboard looks like a line turned to text with "Aa": same size, same left edge
export const typedTextOf = o => {
  const l = inkOf(o);
  return (l.length == 1 && l[0].t) || '';
};
export const renderInk = (o, max = 18) => {
  const w = readTextOf(o) || typedTextOf(o);
  if (w)
    return `<span class="tw raw" style="font-size:calc(${max > 21 ? max * 0.5 * (max > 28 && w.length > 24 ? 0.7 : 1) : Math.min(12, max * 0.68)}*var(--tz,1.3)*var(--u))">${escapeHtml(applyCase(w))}</span>`;
  const es = inkOf(o);
  if (!es.length) return '';
  const b = boundsOf(es),
    H = Math.min(max, Math.max(b[3], 9) * (max > 20 ? 1.7 : 1));
  return `<svg viewBox="${b.join(' ')}" preserveAspectRatio="xMinYMid meet" style="height:calc(${H}*var(--u));width:calc(${(H * b[2]) / b[3]}*var(--u))" aria-hidden="true">${es.map(renderStroke).join('')}</svg>`;
};
// Reading follows the order of the strokes. What is added after erasing (k: what was left) goes to its place
// in the line, not at the end
export const orderStrokes = (l, k) => {
  if (!k?.length) return l;
  const c = e => {
      const b = boundsOf([e]);
      return {
        x: b[0] + b[2] / 2,
        y: b[1],
        z: b[1] + b[3],
      };
    },
    old = l.filter(e => k.includes(e)),
    at = old.map(c),
    g = old.map(() => []),
    end = [];
  for (const e of l)
    if (!k.includes(e)) {
      const q = c(e),
        n = at.findIndex(o => o.x > q.x && o.y < q.z && o.z > q.y);
      (n < 0 ? end : g[n]).push(e);
    }
  return [...old.flatMap((e, n) => [...g[n], e]), ...end];
};
export const inkInNotebook = (x, i) => {
  const z = i.src && (x.zones[i.src.z] || []).filter(e => i.src.ids.includes(e.i));
  return z?.length ? z : i.e || [];
};
export const applyFonts = () => {
  const r = document.documentElement.style,
    k = currentFont(1),
    q = fontFamily(k, 1);
  r.setProperty('--f', fontFamily(currentFont()));
  r.setProperty('--tf', q);
  const base = (fontKey(k) ? 1 : 1.3) * (isUppercaseFont(k) ? 0.82 : 1);
  r.setProperty('--tb', base);
  r.setProperty('--tz', (base * currentSize(1)) / NORMAL_SIZE);
  r.setProperty('--az', currentSize(0) / NORMAL_SIZE);
  r.setProperty('--tt', isUppercaseFont(currentFont()) ? 'uppercase' : 'none');
  if (q == inkFont && inkUppercase == isUppercaseFont(k)) return;
  inkFont = q;
  inkUppercase = isUppercaseFont(k);
  inkScale = (fontKey(k) ? 0.74 : 1) * (inkUppercase ? 0.8 : 1);
  // Text is measured to be framed: draw again once the font is here
  document.fonts
    ?.load(`500 40px ${q}`, 'Aé')
    .then(() => {
      if (inkFont == q && !session.stroke && !session.popup && !Object.keys(session.drafts).length) render();
    })
    .catch(() => {});
};
