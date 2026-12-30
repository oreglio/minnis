// A new version of the site: looked for on every return to the page, installed without interrupting
// (never while something is being read or typed).
import { app } from './app.js';
import { isDialogOpen } from './forms/dialog.js';

let registration = null,
  ready = false, // a new version is in place, only a reload is missing
  wanted = false, // asked for from the settings: reload as soon as possible
  shownAt = Date.now(),
  checkedAt = Date.now(),
  message = '';
export const updateMessage = () => message;

const reloadIfFree = () => {
  const free = !isDialogOpen() && !app?.popup && (document.hidden || Date.now() - shownAt < 6000);
  if (ready && (wanted || free)) {
    ready = false;
    location.reload();
  }
};

export const watchUpdates = async () => {
  const worker = navigator.serviceWorker;
  if (!worker) return;
  let controlled = !!worker.controller;
  worker.addEventListener('controllerchange', () => {
    // The very first installation is not an update
    if (!controlled) {
      controlled = true;
      return;
    }
    ready = true;
    reloadIfFree();
  });
  try {
    registration = await worker.register('sw.js');
  } catch {
    return;
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      shownAt = Date.now();
      if (Date.now() - checkedAt > 60000) {
        checkedAt = Date.now();
        registration.update().catch(() => {});
      }
    }
    reloadIfFree();
  });
};

const say = (text, duration) => {
  message = text;
  app.render();
  if (duration) setTimeout(() => say(''), duration);
};
export const checkForUpdate = async () => {
  if (wanted) return;
  if (!registration) return location.reload();
  wanted = true;
  say('Recherche…');
  try {
    if (!navigator.onLine) throw Error('offline');
    await registration.update();
  } catch {
    wanted = false;
    return say('Pas de réseau', 3000);
  }
  if (ready) return reloadIfFree();
  if (registration.installing || registration.waiting) {
    say('Mise à jour…');
    setTimeout(() => location.reload(), 15000);
    return;
  }
  wanted = false;
  say('✓ À jour', 3000);
};
