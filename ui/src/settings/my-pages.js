import { mondayOf } from '../lib/dates.js';
import { showsProjects } from '../notebooks/places.js';
import { state } from '../state/store.js';

// What Home and Today show, and in which order: state.pg = { home: [...], day: [...] }, only the blocks
// shown. Nothing saved: the pages as they come.
export const BLOCKS = {
  note: ['Noter vite', 'une ligne pour ne pas perdre une idée'],
  now: ['Maintenant', 'les réunions et tâches du jour'],
  resume: ['Reprendre', 'tes dernières notes'],
  strip: ['Les jours de la semaine', 'du lundi au dimanche, en un coup d’œil'],
  late: ['Reportées', 'à part, sinon dans À faire'],
  prio: ['Mes priorités', 'trois lignes, pas plus'],
  hab: ['Habitudes', 'à cocher'],
  todo: ['À faire', 'les tâches du jour'],
  meet: ['Réunions', 'avec leurs notes'],
  notes: ['Notes', 'et décisions du jour'],
  week: ['Cette semaine', 'ce qui n’a pas de jour précis'],
  proj: ['Projets', 'la prochaine action de chacun'],
};
// Every block a page can show, in its natural order
const ALL = {
  home: ['note', 'prio', 'now', 'resume', 'hab', 'meet', 'week', 'proj'],
  day: ['strip', 'late', 'prio', 'hab', 'todo', 'meet', 'notes', 'week', 'proj'],
};
export const PROFILES = {
  simple: {
    name: 'Simple',
    about: 'Noter et faire, rien d’autre.',
    home: ['note', 'now'],
    day: ['prio', 'todo', 'notes'],
  },
  usual: {
    name: 'Équilibré',
    about: 'Minnis comme au départ.',
    home: ['note', 'now', 'resume'],
    day: ['strip', 'late', 'prio', 'hab', 'todo', 'meet', 'notes', 'proj'],
  },
  full: {
    name: 'Complet',
    about: 'Tout sous les yeux : habitudes, projets, semaine.',
    home: ['note', 'prio', 'now', 'hab', 'meet', 'week', 'proj'],
    day: ALL.day,
  },
};
const same = (a, b) => a.join() == b.join();

// From a backup, or a later version: only what this one knows, once
export const chosenBlocks = page => {
  const saved = state.pg?.[page];
  return Array.isArray(saved) ? [...new Set(saved)].filter(k => ALL[page].includes(k)) : PROFILES.usual[page];
};
export const hiddenBlocks = page => ALL[page].filter(k => !chosenBlocks(page).includes(k));
export const isUsual = page => same(chosenBlocks(page), PROFILES.usual[page]);
export const currentProfile = () =>
  Object.keys(PROFILES).find(k => ['home', 'day'].every(p => same(chosenBlocks(p), PROFILES[k][p]))) || '';
// Hidden everywhere in Settings, Sections: chosen here, it waits
export const isSectionHidden = k => (k == 'proj' && !showsProjects()) || (k == 'hab' && !state.hbv);
export const shownBlocks = page => chosenBlocks(page).filter(k => !isSectionHidden(k));

export const setBlocks = (page, blocks) => {
  state.pg = { ...state.pg, [page]: blocks };
};
export const applyProfile = name => {
  if (name == 'usual') delete state.pg;
  else state.pg = { home: [...PROFILES[name].home], day: [...PROFILES[name].day] };
};
// Shown again: before the first block that naturally comes after it
export const toggleBlock = (page, k) => {
  const on = chosenBlocks(page);
  if (on.includes(k))
    return setBlocks(
      page,
      on.filter(x => x != k),
    );
  if (!ALL[page].includes(k)) return;
  const rank = x => ALL[page].indexOf(x),
    at = on.findIndex(x => rank(x) > rank(k)),
    next = [...on];
  next.splice(at < 0 ? on.length : at, 0, k);
  setBlocks(page, next);
};
export const moveBlock = (page, k, by) => {
  const on = [...chosenBlocks(page)],
    from = on.indexOf(k),
    to = from + by;
  if (from < 0 || to < 0 || to >= on.length) return;
  [on[from], on[to]] = [on[to], on[from]];
  setBlocks(page, on);
};

// The page of the first opening of the day (state.op). After that, Minnis opens where it was left
export const firstView = (last = ['home', '']) =>
  ({
    day: ['day', state.today],
    week: ['week', mondayOf(state.today)],
    last: ['day', 'list'].includes(last[0]) ? ['day', state.today] : last,
  })[state.op] || ['home', ''];
