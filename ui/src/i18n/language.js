import { hasOwn } from '../lib/text.js';

export let dayNames;
export let longDayNames;
export let monthNames;
export let shortMonthNames;
export let language = '';
export const setLanguage = l => {
  if (l == language) return;
  language = l;
  document.documentElement.lang = l;
  [dayNames, longDayNames, monthNames, shortMonthNames] = (
    l == 'en'
      ? [
          'Sun Mon Tue Wed Thu Fri Sat',
          'Sunday Monday Tuesday Wednesday Thursday Friday Saturday',
          'January February March April May June July August September October November December',
          'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
        ]
      : [
          'dim. lun. mar. mer. jeu. ven. sam.',
          'Dimanche Lundi Mardi Mercredi Jeudi Vendredi Samedi',
          'janvier février mars avril mai juin juillet août septembre octobre novembre décembre',
          'janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.',
        ]
  ).map(x => x.split(' '));
};
export const translate = t => {
  const m = /^([‹↻✓+→]\s*)?(.*?)(\s*[▾›])?$/s.exec(t),
    c = m[2];
  let r = hasOwn(phrases, c) ? phrases[c] : null;
  if (r == null)
    for (const [x, f] of patterns) {
      const q = x.exec(c);
      if (q) {
        r = f(...q);
        break;
      }
    }
  if (r == null) {
    window.folioMiss?.add(t);
    return t;
  }
  return (m[1] || '') + r + (m[3] || '');
};
export const translateTree = e => {
  const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode,
      t = n.data.trim().replace(/\s+/g, ' ');
    if (!/[a-zà-ÿ]/i.test(t) || n.parentElement?.closest('.hw,.raw')) continue;
    const v = t == 'Annuler' && n.parentElement.closest('[data-a="undo"]') ? 'Undo' : translate(t);
    if (v !== t) n.data = n.data.match(/^\s*/)[0] + v + n.data.match(/\s*$/)[0];
  }
  for (const x of [e, ...e.querySelectorAll('[aria-label],[placeholder]')])
    for (const a of ['aria-label', 'placeholder']) {
      const t = x.getAttribute(a);
      if (t) x.setAttribute(a, translate(t));
    }
};
// What is added outside a full drawing: search, waiting banner
export const translationObserver = new MutationObserver(l => {
  if (language != 'en') return;
  for (const m of l)
    for (const n of m.addedNodes)
      if (n.nodeType == 1 && n.isConnected && n.tagName != 'path') translateTree(n);
  translationObserver.takeRecords();
});

const phrases = {};
const patterns = [];
export const addTranslations = (words, rules) => {
  Object.assign(phrases, words);
  patterns.push(...rules);
};
