import { setLanguage, translationObserver } from './i18n/language.js';
import { applyFonts } from './ink/strokes.js';
import { recoverDrafts } from './input/drafts.js';
import { DEMO_STORAGE_KEY, currentDate, native, remote, root } from './platform/env.js';
import { startAutoReading } from './reading/convert.js';
import { followLanguage } from './reading/language.js';
import { firstView } from './settings/my-pages.js';
import { findDamage } from './state/integrity.js';
import { createDemoState, createEmptyState, createFirstState } from './state/schema.js';
import { session } from './state/session.js';
import { fillMissingFields, replaceState, save, state, unpackRecords } from './state/store.js';
import { render } from './ui/refresh.js';

export function loadState() {
  setLanguage('fr');
  if (native) {
    document.documentElement.classList.add('app');
    const records = JSON.parse(native.load()),
      damage = native.onTrial?.() && findDamage(records);
    if (damage) throw Error(damage);
    replaceState(unpackRecords(records) || createFirstState(navigator.language));
    if (state.today != currentDate()) {
      state.today = currentDate();
      state.view = firstView(state.view);
    }
  } else if (remote)
    replaceState(remote.prepareState(unpackRecords(remote.records) || createEmptyState(), currentDate()));
  else {
    try {
      replaceState(JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY)));
    } catch {}
    replaceState(window.claude?.hot?.data?.S || state || createDemoState());
  }
  fillMissingFields();
  session.penSeen = !!state.pen;
  recoverDrafts();
  if (!native)
    window.claude?.hot?.snapshot?.(() => ({
      S: state,
    }));
  translationObserver.observe(root, {
    childList: true,
    subtree: true,
  });
}
export function announceCapabilities() {
  // Tells the web what this version can receive: 1, a typed note; 2, a ticked habit; 3, a move; 4, a priority;
  // 5, a new list or project
  if (native && state.cap !== 5) {
    state.cap = 5;
    save();
  }
}
export function firstRender() {
  followLanguage();
  applyFonts();
  render();
  // Restore: the page is displayed, the copy from before is no longer needed
  if (native?.onTrial?.()) native.accept();
  setTimeout(startAutoReading, 1500);
  document.fonts?.load('500 40px Caveat').then(() => {
    if (!session.stroke && !Object.keys(session.drafts).length) render();
  });
}
