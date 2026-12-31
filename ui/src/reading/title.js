import { splitRows } from './convert.js';
import { inkOf, isSameInk, readTextOf, signatureOf } from '../ink/strokes.js';
import { isWeekTitle } from '../notebooks/weeks.js';
import { native } from '../platform/env.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { render } from '../ui/refresh.js';

// The title of a week is read while its window is open: "Aa" shows the text at once, before saving.

const KEY = 'title';
const PAUSE = 900; // after the last stroke, so that a word is not read letter by letter
let timer = 0;

const openTitle = () => (session.popup?.t == 'name' && isWeekTitle(session.popup.k) ? session.popup : null);
const inkSignature = p => signatureOf(inkOf(p));

// The text of the ink as it is now, or an empty string
export const titleText = p => readTextOf({ ...p, tv: 1 });

// Corrected by hand first, then already read elsewhere
const knownText = p => {
  const s = inkSignature(p),
    kept = state.names[p.k]?.tx,
    read = state.ocr?.['n' + p.k];
  if (isSameInk(kept?.s, s)) return kept;
  return read?.t && isSameInk(read.sig, s) ? { s, t: read.t.slice(0, 300) } : null;
};

export const readTitle = () => {
  clearTimeout(timer);
  const p = openTitle();
  if (!p) return;
  p.reading = '';
  if (!p.asText || !p.e.length || titleText(p)) return;
  const known = knownText(p);
  if (known) p.tx = known;
  else if (native?.reader() == 'ready') {
    p.reading = 'wait';
    native.read(
      JSON.stringify([{ b: state.book, k: KEY, sig: inkSignature(p), l: splitRows(p.e.filter(e => !e.t)) }]),
    );
  }
};
export const readTitleSoon = () => {
  clearTimeout(timer);
  if (openTitle()?.asText) timer = setTimeout(() => session.stroke || (readTitle(), render()), PAUSE);
};

// What the tablet read: keeps the title, gives back the rest
export const receiveTitle = answer => {
  const p = openTitle();
  if (!Array.isArray(answer)) {
    if (p?.reading == 'wait') {
      p.reading = 'none';
      if (!session.stroke) render();
      // Nothing else was being read: this failure is ours alone
      if (!session.readingStatus) return null;
    }
    return answer;
  }
  const title = answer.find(x => x.k == KEY);
  if (!title) return answer;
  if (p?.reading == 'wait' && title.sig == inkSignature(p)) {
    p.reading = title.t ? '' : 'none';
    if (title.t) p.tx = { s: title.sig, t: title.t.slice(0, 300) };
    if (!session.stroke) render();
  }
  const rest = answer.filter(x => x != title);
  return rest.length ? rest : null;
};
