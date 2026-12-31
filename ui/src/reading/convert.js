import { boundsOf, inkOf, isSameInk, readTextOf, signatureOf } from '../ink/strokes.js';
import { native, remote } from '../platform/env.js';
import { readingEntries } from './entries.js';
import { notebookAsReadable, readableLines, readingKey, readingOf, updateReadable } from './readable.js';
import { refreshSearch } from './search.js';
import { session } from '../state/session.js';
import { notebookData, save, state } from '../state/store.js';
import { renderPill } from '../ui/components.js';
import { render } from '../ui/refresh.js';

// In the app: reading happens on the tablet, line by line, in small batches. Dots and accents join the
// nearest line.
export const splitRows = l => {
  const a = l.map((e, n) => {
      const b = boundsOf([e]);
      return {
        e,
        n,
        h: b[3] - 4,
        y: b[1] + b[3] / 2,
      };
    }),
    H = a
      .map(x => x.h)
      .filter(h => h > 4)
      .sort((x, y) => x - y),
    m = H[H.length >> 1] || 8,
    out = [],
    big = a.filter(x => x.h >= m * 0.45).sort((x, y) => x.y - y.y);
  for (const x of big) {
    const r = out.at(-1);
    if (r && x.y - r.y < Math.max(8, m * 0.75)) {
      r.l.push(x);
      r.y += (x.y - r.y) / r.l.length;
    } else
      out.push({
        y: x.y,
        l: [x],
      });
  }
  for (const x of a)
    if (!big.includes(x)) {
      const r = out.reduce(
        (p, q) => (!p || Math.abs(q.y - x.y - m * 0.3) < Math.abs(p.y - x.y - m * 0.3) ? q : p),
        null,
      );
      r
        ? r.l.push(x)
        : out.push({
            y: x.y,
            l: [x],
          });
    }
  return out.map(r => r.l.sort((x, y) => x.n - y.n).map(x => x.e.p));
};
// Waiting to be read: the "Original" line keeps its place, so the page does not jump when the text arrives
export const isBeingRead = i => !!(i.av && native?.reader() == 'ready');
export const readNext = () => {
  if (session.readingStatus || native.reader() != 'ready') return;
  const l = readingEntries().filter(e => !e.read);
  if (!l.length) return;
  {
    const w = e =>
      session.wantedReading &&
      (e.b.id == session.wantedReading.b || e.k[0] == 'k') &&
      session.wantedReading.l.has(e.k)
        ? 2
        : e.k[0] == 'k'
          ? +!!e.b.n.av
          : /^[xhnt]/.test(e.k) && readableLines(notebookData(e.b.id)).find(i => readingKey(i) == e.k)?.av
            ? 1
            : 0;
    const rank = new Map(l.map(e => [e, w(e)]));
    l.sort((a, b) => rank.get(b) - rank.get(a));
  }
  session.readingStatus = `Lecture de ton écriture, encore ${l.length}…`;
  native.read(
    JSON.stringify(
      l.slice(0, 8).map(e => ({
        b: e.b.id,
        k: e.k,
        sig: e.sig,
        l: splitRows(e.mine),
      })),
    ),
  );
};
export const showAsText = l => {
  let none = 0;
  const wait = [];
  for (const i of l) {
    const s = signatureOf(inkOf(i));
    if (isSameInk(i.tx?.s, s)) {
      updateReadable(state, i, {
        tv: 1,
      });
      continue;
    }
    const t = readingOf(i);
    if (t == null) wait.push(readingKey(i));
    else if (t)
      updateReadable(state, i, {
        tx: {
          s,
          t: t.slice(0, 300),
        },
        tv: 1,
      });
    else none++;
  }
  return {
    none,
    wait,
  };
};
// A failure is often brief: tries again by itself, three times
let failures = 0;
export const receiveReading = l => {
  session.readingStatus = '';
  const w = session.wantedReading;
  if (!Array.isArray(l)) {
    session.readingError = 'La lecture a échoué : ' + l;
    if (++failures <= 3) setTimeout(readNext, 3000);
    session.wantedReading = null;
    if (w && !session.stroke && !session.popup)
      session.popup = {
        t: 'txn',
      };
  } else {
    session.readingError = '';
    failures = 0;
    for (const x of l) {
      const d = notebookData(x.b);
      if (d)
        (d.ocr ??= {})[x.k] = {
          sig: x.sig,
          t: x.t,
          a: x.a,
        };
    }
    const au = applyAutoReading();
    if (w && w.b == state.book) {
      const r = showAsText(
        [...readableLines(state), ...state.books.map(notebookAsReadable)].filter(i => w.l.has(readingKey(i))),
      );
      session.wantedReading = r.wait.length
        ? {
            b: w.b,
            l: new Set(r.wait),
          }
        : null;
      if (r.none && !session.stroke && (!session.popup || session.popup.t == 'hab'))
        session.popup = {
          t: 'txn',
          none: 1,
        };
    } else session.wantedReading = null;
    save();
    readNext();
    if (
      (w || au) &&
      !session.stroke &&
      !session.lassoDraft &&
      (!session.popup || session.popup.t == 'txn' || session.popup.t == 'hab') &&
      !Object.keys(session.drafts).length
    )
      render();
  }
  refreshSearch();
};
// av: written with "Aa" on, to be turned to text once read. Kept with the task: survives a restart.
// Unreadable: the ink stays, silently.
export const applyAutoReading = () => {
  let n = 0;
  for (const b of state.books) {
    const d = notebookData(b.id);
    for (const i of [...readableLines(d), notebookAsReadable(b)])
      if (i.av) {
        const s = signatureOf(inkOf(i)),
          r = d.ocr?.[readingKey(i)];
        if (s && !isSameInk(r?.sig, s)) continue;
        if (typeof i.id == 'string')
          updateReadable(d, i, {
            av: null,
          });
        else delete i.av;
        const t = (
          inkOf(i)
            .filter(e => e.t)
            .map(e => e.t)
            .join(' ') +
          ' ' +
          (r?.t || '')
        ).trim();
        if (s && r.t && t) {
          updateReadable(d, i, {
            tx: {
              s,
              t: t.slice(0, 300),
            },
            tv: 1,
          });
        }
        n++;
      }
  }
  return n;
};
export const hasPendingReading = () =>
  state.books.some(b => b.n.av || readableLines(notebookData(b.id)).some(i => i.av));
export const startAutoReading = () => {
  if (!native || !hasPendingReading()) return;
  if (applyAutoReading()) {
    save();
    if (
      !session.stroke &&
      (!session.popup || session.popup.t == 'hab') &&
      !session.lassoDraft &&
      !Object.keys(session.drafts).length
    )
      render();
  }
  readNext();
};
// "Aa" on a handwritten name; a typed name is already text
export const nameTextButtons = (k, o = state.names[k], i = 'n' + k) => {
  return !o.e?.some(e => !e.t) || o.t
    ? ''
    : (readTextOf(o) ? renderPill('Corriger', 'txe|' + i) : '') +
        (remote
          ? ''
          : renderPill(session.wantedReading?.l.has(i) ? 'Lecture…' : 'Aa', 'txm|' + i, !!readTextOf(o)));
};
