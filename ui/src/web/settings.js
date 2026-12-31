import { app } from './app.js';
import { local } from './storage.js';
import { forgetVault } from './sync/pull.js';
import { checkForUpdate, updateMessage } from './updates.js';
import { formatCode } from './vault/code.js';

const VERSION = 'VERSION_SITE'; // written by web/build.py

let copyMessage = '',
  confirmUnlink = false;

// Habits as a tab at the bottom, or inside Tasks: each device has its choice
export const isHabitTabChosen = () => !!local.get('hbt');

// The tablet's typeface, unless this device chose another one. forTasks: the one tasks are shown in
export const chosenFont = (forTasks, choice) => {
  const key = forTasks ? 'police-taches' : 'police',
    byDefault = forTasks ? 'caveat' : 'manrope',
    onTablet = (forTasks ? app?.state.fw : app?.state.fn) || '';
  if (choice !== undefined) local.set(key, choice == onTablet ? null : choice || byDefault);
  const chosen = local.get(key);
  if (!chosen) return onTablet;
  return chosen == byDefault ? '' : chosen;
};

// The size of texts, in points: its own on each device
export const chosenSize = (forTasks, choice) => {
  const key = forTasks ? 'taille-taches' : 'taille';
  if (choice !== undefined) local.set(key, choice == 10 ? null : choice);
  return +local.get(key) || 10;
};

export const clearAddress = () => history.replaceState(null, '', location.pathname);

export const renderSettings = () => {
  const { state, renderPill: pill } = app,
    line = (label, buttons) => `<div class="ln"><b>${label}</b><div class="ps">${buttons}</div></div>`;
  return `<section class="grp"><h3>Affichage</h3>${line(
    'Langue',
    `<select class="p lg raw" aria-label="Langue">${Object.entries(app.languages)
      .map(
        ([code, { name }]) =>
          `<option value="${code}" ${code == app.languageCode() ? 'selected' : ''}>${name}</option>`,
      )
      .join('')}</select>`,
  )}${line('Police', pill(`<span class="raw">${app.fontName(app.currentFont())}</span>&nbsp;›`, 'go|pol|'))}${
    state.hbv
      ? line(
          'Habitudes',
          pill('Dans Tâches', 'ro|hb0', !isHabitTabChosen()) +
            pill('Onglet en bas', 'ro|hb1', isHabitTabChosen()),
        )
      : ''
  }</section>
    <section class="grp"><h3>Cet appareil</h3>${line(
      'Version',
      pill(updateMessage() || 'Mettre à jour', 'ro|maj') + `<span class="raw vsn">${VERSION}</span>`,
    )}<div class="ln"><b>Code</b><div class="raw code">${formatCode(local.get('code') || '')}</div></div>${line(
      '',
      pill(copyMessage || 'Copier le lien', 'ro|copy') +
        pill(confirmUnlink ? 'Confirmer' : 'Dissocier', 'ro|unlink'),
    )}<div class="empty">Ce code ouvre tous tes carnets synchronisés et permet d’y ajouter : ne le donne à personne.</div></section>`;
};

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(location.origin + '/#' + formatCode(local.get('code')));
    copyMessage = 'Copié';
  } catch {
    copyMessage = 'Copie impossible';
  }
  app.render();
  setTimeout(() => {
    copyMessage = '';
    app.render();
  }, 2000);
};
// Asked twice: the page is drawn again by the caller, with « Confirmer »
const unlink = async () => {
  if (!confirmUnlink) {
    confirmUnlink = true;
    setTimeout(() => {
      confirmUnlink = false;
      app.render();
    }, 4000);
    return;
  }
  await forgetVault();
  local.set('carnet', null);
  clearAddress();
  location.reload();
};
const setHabitTab = on => {
  local.set('hbt', on ? 1 : null);
  app.render();
};

export const runSetting = name =>
  ({
    maj: checkForUpdate,
    hb0: () => setHabitTab(false),
    hb1: () => setHabitTab(true),
    copy: copyLink,
    unlink,
  })[name]?.();

// Each device keeps its own language
export const listenToLanguage = () =>
  document.addEventListener('change', e => {
    if (!e.target.matches?.('select.lg')) return;
    local.set('lang', e.target.value);
    app.state.lang = e.target.value;
    app.render();
  });
