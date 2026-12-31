import { splitRows } from './convert.js';
import { inkOf, isSameInk, readTextOf, signatureOf } from '../ink/strokes.js';
import { native } from '../platform/env.js';
import { findReadable, readingKey } from './readable.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { render } from '../ui/refresh.js';

// What is written in a window, a name, a title or a line written again, is read while the window is open:
// "Aa" shows the text at once, before saving.

const KEY = 'title';
const PAUSE = 900; // after the last stroke, so that a word is not read letter by letter
let timer = 0;

const openTitle = () => (['name', 'rew'].includes(session.popup?.t) ? session.popup : null);
const inkSignature = p => signatureOf(inkOf(p));

// The text of the ink as it is now, or an empty string
export const titleText = p => readTextOf({ ...p, tv: 1 });

// The switch is offered where the tablet can read
export const canReadTitle = () => native?.reader() == 'ready';
export const wantsText = () => !!(native && state.aa);

// A line may start with typed words: they stay in front of what was read
const wholeText = (p, read) =>
  [
    ...inkOf(p)
      .filter(e => e.t)
      .map(e => e.t),
    read,
  ]
    .join(' ')
    .trim()
    .slice(0, 300);
// What is being named or written again, if it exists already
const edited = p => {
  if (p.t == 'rew') return findReadable(p.id);
  if (p.k[0] == 'C') return findReadable('k' + p.k.slice(1));
  return p.k[0] == '+' ? undefined : findReadable('n' + p.k);
};
// Corrected by hand first, then already read elsewhere
const knownText = p => {
  const s = inkSignature(p),
    line = edited(p);
  if (!line) return null;
  if (isSameInk(line.tx?.s, s)) return line.tx;
  const read = (line.bk ? notebookData(line.bk) : state)?.ocr?.[readingKey(line)];
  return read?.t && isSameInk(read.sig, s) ? { s, t: wholeText(p, read.t) } : null;
};

// What is saved next to the ink: its text, shown if asked for (tv), or still to be read (av)
export const textFields = (p, old) => {
  const tx = p.tx || old?.tx,
    kept = tx ? { tx } : {};
  if (!p.asText) return kept;
  return readTextOf({ e: p.e, tx, tv: 1 }) ? { ...kept, tv: 1 } : { ...kept, av: 1 };
};

export const readTitle = () => {
  clearTimeout(timer);
  const p = openTitle();
  if (!p) return;
  p.reading = '';
  if (!p.asText || !p.e.length || titleText(p)) return;
  const known = knownText(p);
  if (known) p.tx = known;
  else if (canReadTitle()) {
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
    if (title.t) p.tx = { s: title.sig, t: wholeText(p, title.t) };
    if (!session.stroke) render();
  }
  const rest = answer.filter(x => x != title);
  return rest.length ? rest : null;
};
