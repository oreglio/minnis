// A new notebook, on Wednesday 30 December 2026.
import { setLanguage } from '../src/i18n/language.js';
import { createEmptyState } from '../src/state/schema.js';
import { fillMissingFields, replaceState, state } from '../src/state/store.js';

export const TODAY = '2026-12-30';
export const newNotebook = (fields = {}) => {
  setLanguage('fr');
  replaceState({ ...createEmptyState(), today: TODAY, ...fields });
  fillMissingFields();
  return state;
};
export const task = (id, fields = {}) => ({
  id,
  k: 't',
  due: null,
  first: null,
  place: 'B01',
  e: [],
  ...fields,
});
