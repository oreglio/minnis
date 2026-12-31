import { hasOwn } from '../lib/text.js';
import { LANGUAGES } from './languages.js';

export let dayNames;
export let longDayNames;
export let monthNames;
export let shortMonthNames;
export let language = '';
export const setLanguage = l => {
  if (l == language) return;
  language = l;
  document.documentElement.lang = l;
  ({
    days: dayNames,
    longDays: longDayNames,
    months: monthNames,
    shortMonths: shortMonthNames,
  } = LANGUAGES[l]);
};
// Day names inside a sentence: capitals stay only where the language wants them
export const dayInSentence = n =>
  LANGUAGES[language].capitalDays ? longDayNames[n] : longDayNames[n].toLowerCase();
// 3 mars, 3. März, 3 de marzo
export const dayNumber = n => n + (LANGUAGES[language].dayDot ? '.' : '');
const of = () => LANGUAGES[language].of ?? '';
export const dayWithMonth = (n, month) =>
  `${dayNumber(n)} ${of()}${(LANGUAGES[language].inDate ?? monthNames)[month]}`;
export const dayMonthYear = (n, month, year) => `${dayWithMonth(n, month)} ${of()}${year}`;
export const weekLetter = () => LANGUAGES[language].week;
export const isTranslated = () => language != 'fr';

const words = {};
const rules = {};
export const addTranslations = (code, phrases, patterns = []) => {
  Object.assign((words[code] ??= {}), phrases);
  (rules[code] ??= []).push(...patterns);
};

const lookUp = (text, context = '') => {
  const known = words[language];
  for (const key of [text + context, text]) if (hasOwn(known, key)) return known[key];
  for (const [regex, build] of rules[language]) {
    const found = regex.exec(text);
    if (found) return build(...found);
  }
  return null;
};
// context: the same French word can need two translations, such as « Fin », an end or a thin line
export const translate = (t, context = '') => {
  if (!isTranslated()) return t;
  const m = /^([‹↻✓+→]\s*)?(.*?)(\s*[▾›])?$/s.exec(t),
    c = m[2];
  let r = lookUp(c, context);
  // Inside a sentence, « chaque lundi » is « Chaque lundi » without its capital
  if (r == null && /^[a-zà-ÿ]/.test(c)) {
    const upper = c[0].toUpperCase() + c.slice(1);
    r = lookUp(upper);
    if (r != null) r = r[0].toLowerCase() + r.slice(1);
  }
  if (r == null) {
    window.folioMiss?.add(t);
    return t;
  }
  return (m[1] || '') + r + (m[3] || '');
};
const CONTEXTS = [
  ['[data-a="undo"]', ' (action)'],
  ['[data-a^="cfg|pw|"]', ' (trait)'],
];
const contextOf = e => CONTEXTS.find(([selector]) => e.closest(selector))?.[1];
export const translateTree = e => {
  const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode,
      t = n.data.trim().replace(/\s+/g, ' ');
    if (!/[a-zà-ÿ]/i.test(t) || n.parentElement?.closest('.hw,.raw')) continue;
    const v = translate(t, contextOf(n.parentElement));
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
  if (!isTranslated()) return;
  for (const m of l)
    for (const n of m.addedNodes)
      if (n.nodeType == 1 && n.isConnected && n.tagName != 'path') translateTree(n);
  translationObserver.takeRecords();
});
