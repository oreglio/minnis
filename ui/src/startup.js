import { setLanguage, translationObserver } from './i18n/language.js';
import { applyFonts } from './ink/strokes.js';
import { recoverDrafts } from './input/drafts.js';
import { DEMO_STORAGE_KEY, currentDate, native, remote, root } from './platform/env.js';
import { startAutoReading } from './reading/convert.js';
import { findDamage } from './state/integrity.js';
import { createDemoState, createEmptyState } from './state/schema.js';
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
    replaceState(unpackRecords(records) || createEmptyState());
    if (state.today != currentDate()) {
      state.today = currentDate();
      state.view = ['home', ''];
    }
  } else if (remote) replaceState(remote.fit(unpackRecords(remote.rec) || createEmptyState(), currentDate()));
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
  // Dit au web ce que cette version sait recevoir : 1, une note tapée ; 2, une habitude cochée
  if (native && state.cap !== 4) {
    state.cap = 4;
    save();
  }
}
export function firstRender() {
  applyFonts();
  render();
  // Restauration : la page s’est affichée, la copie d’avant ne sert plus
  if (native?.onTrial?.()) native.accept();
  setTimeout(startAutoReading, 1500);
  document.fonts?.load('500 40px Caveat').then(() => {
    if (!session.stroke && !Object.keys(session.drafts).length) render();
  });
}
