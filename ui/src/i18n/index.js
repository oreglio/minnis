import * as cs from './cs.js';
import * as de from './de.js';
import { registerEnglish } from './en.js';
import * as es from './es.js';
import * as it from './it.js';
import { addTranslations } from './language.js';
import * as nl from './nl.js';
import * as pt from './pt.js';

// Every language but French, in which the page is written
export const registerLanguages = () => {
  registerEnglish();
  for (const [code, { PHRASES, PATTERNS }] of Object.entries({ cs, de, es, it, nl, pt }))
    addTranslations(code, PHRASES, PATTERNS);
};
