// window.FolioRO: all the planner page can ask of the web. Its presence is how the page knows where it runs
// (platform/env.js).
import { setApp } from './app.js';
import { openAddForm } from './forms/add.js';
import { openMoveForm } from './forms/move.js';
import { openNoteForm } from './forms/note.js';
import { can, mayRun } from './permissions.js';
import { isPhone, listenToNotebooks, renderPhone } from './phone/phone.js';
import { adaptPage } from './read-only.js';
import { tickHabit, tickTask, togglePriority } from './requests.js';
import {
  chosenFont,
  chosenSize,
  isHabitTabChosen,
  listenToLanguage,
  renderSettings,
  runSetting,
} from './settings.js';
import { local } from './storage.js';
import { settleQueue } from './sync/queue.js';
import { paintStatus } from './sync/status-line.js';
import { webTranslations } from './translations.js';
import { openedRecords, vault } from './vault/vault.js';

export const remote = {
  app: undefined, // the page's functions, kept here for the tests
  connect(page) {
    remote.app = page;
    setApp(page);
    listenToNotebooks();
    listenToLanguage();
  },

  // Data
  get records() {
    return openedRecords();
  },
  get queue() {
    return vault.queue.map(entry => entry.request);
  },
  get canRequest() {
    return can.request;
  },
  settleQueue,
  // Each device opens on Home, with its own language and its own choice about done tasks
  prepareState(state, today) {
    Object.assign(state, { today, view: ['home', ''], back: [], tool: 'pen', hdn: !!local.get('masquer') });
    state.shelf ??= {};
    const language = local.get('lang');
    if (language) state.lang = language;
    const weeks = local.get('semaines');
    if (weeks) state.wv = weeks == 'y' ? 'y' : '';
    return state;
  },
  rememberNotebook: id => local.set('carnet', id),
  lastNotebook: () => local.get('carnet'),
  rememberDoneHidden: hidden => local.set('masquer', hidden ? '1' : null),

  // Display
  isPhone,
  renderPhone(root, translate) {
    renderPhone(root, translate);
    paintStatus();
  },
  adaptPage,
  renderSettings,
  chosenFont,
  chosenSize,
  isHabitTabChosen,
  translations: webTranslations,

  // Actions
  mayRun,
  runSetting,
  tickTask,
  tickHabit,
  togglePriority,
  openAddForm,
  openNoteForm,
  openMoveForm,
};
