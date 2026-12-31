import { session } from '../state/session.js';
import { renderSyncPopup, renderUpdatePopup } from '../sync/status.js';
import { calendarsPopup, dayPopup, notebookDatePopup, timePopup } from './popups/dates.js';
import { habitPopup, habitTargetPopup, moveHabitPopup } from './popups/habits.js';
import { duplicatePopup, moveToNotebookPopup, notebooksPopup } from './popups/notebooks.js';
import { archivePlacePopup, deletePlacesPopup, namePopup, placePickerPopup } from './popups/places.js';
import { languagePopup, sectionsPopup } from './popups/settings.js';
import {
  editTextPopup,
  kindPopup,
  repeatPopup,
  rewritePopup,
  showAsTextPopup,
  taskPickerPopup,
} from './popups/tasks.js';

// One popup per value of session.popup.t; by default, the one that asks for a name.
const popups = {
  kind: kindPopup,
  rew: rewritePopup,
  rep: repeatPopup,
  task: taskPickerPopup,
  txe: editTextPopup,
  txn: showAsTextPopup,
  day: dayPopup,
  time: timePopup,
  date: notebookDatePopup,
  ag: calendarsPopup,
  hab: habitPopup,
  dup: duplicatePopup,
  mv: moveToNotebookPopup,
  bks: notebooksPopup,
  arch: archivePlacePopup,
  hdel: deletePlacesPopup,
  pick: placePickerPopup,
  hbto: () => (session.popup.how ? moveHabitPopup() : habitTargetPopup()),
  sync: renderSyncPopup,
  sec: sectionsPopup,
  lang: languagePopup,
  maj: renderUpdatePopup,
};

export const renderPopup = () => {
  const { t } = session.popup;
  const content = (popups[t] ?? namePopup)();
  return `<button class="veil" data-a="popx" aria-label="Fermer"></button><div class="pop ${t == 'bks' ? 'mnu' : ''}" role="dialog">${content}</div>`;
};
