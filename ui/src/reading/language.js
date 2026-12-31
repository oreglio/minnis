import { LANGUAGES, knownLanguage } from '../i18n/languages.js';
import { native } from '../platform/env.js';
import { state } from '../state/store.js';

// Handwriting is read with one model per language, downloaded once. The tablet follows the language of the
// app, except when another model is already there: that one stays until asked otherwise.
export const readingLanguage = () => {
  const tag = native.readerLang?.();
  return Object.keys(LANGUAGES).find(code => LANGUAGES[code].reads == tag);
};
export const followLanguage = download =>
  native?.readIn?.(LANGUAGES[knownLanguage(state.lang)].reads, !!download);
