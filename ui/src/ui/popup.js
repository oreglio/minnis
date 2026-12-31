import { session } from '../state/session.js';
import { escapeHtml } from '../lib/text.js';
import { renderInk } from '../ink/strokes.js';
import { renderSyncPopup, renderUpdatePopup } from '../sync/status.js';
import { renderPill } from './components.js';
import {
  calendarsPopup,
  calendarTitlePopup,
  dayPopup,
  notebookDatePopup,
  timePopup,
} from './popups/dates.js';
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
  removeMeeting: () => {
    const { m, target, source, waiting } = session.popup,
      direct = target?.mode == 'delete',
      label = !m.ev ? 'Supprimer de Minnis' : direct ? 'Supprimer de l’agenda' : 'Ouvrir l’agenda',
      warning = !m.ev
        ? 'Minnis seulement, notes comprises. Une copie envoyée à Outlook restera dans son agenda.'
        : !target
          ? 'Lien non vérifié. Actualise les agendas avant de réessayer.'
          : direct
            ? 'Supprimer cet événement entier de l’agenda Android ? Les participants peuvent être avertis. Les notes manuscrites resteront dans Minnis.'
            : target.mode == 'series'
              ? 'Réunion récurrente. Dans l’agenda, choisis uniquement cette occurrence, jamais la série.'
              : 'Suppression directe non vérifiée. Vérifie cet événement dans l’agenda.';
    return `<h3>${m.ev ? 'Événement de l’agenda' : 'Supprimer la réunion ?'}</h3>
      ${target ? `<p class="raw">${escapeHtml(target.title || 'Sans titre')}</p><p class="raw">${escapeHtml(target.name)} · ${escapeHtml(target.account)}</p>` : `<div class="bigink">${renderInk(m)}</div>`}
      <p>${escapeHtml(source?.start || source?.d || m.d)}${source?.last && source.last != source.start ? ' – ' + escapeHtml(source.last) : ''} <span>${(source || m).allDay ? 'Toute la journée' : escapeHtml(source?.time ?? m.h ?? '')}</span></p>
      <p>${warning}</p><div class="go">${renderPill('Annuler', 'popx', 1)}${waiting || (m.ev && !target) ? '' : renderPill(label, 'confirmRemoval')}</div>`;
  },
  removalResult: () => {
    const result = session.popup.result;
    return `<p>${result == 'deleted' ? 'Supprimé de l’agenda Android. Vérifie la synchronisation dans Outlook.' : result == 'denied' ? 'Accès refusé. Réunion conservée.' : 'Suppression non confirmée. Réunion conservée. Actualise les agendas.'}</p><div class="go">${renderPill('Fermer', 'popx')}</div>`;
  },
  calendarTitle: calendarTitlePopup,
  calendarEditorError: () =>
    `<h3>Éditeur d’agenda indisponible</h3><p>Android ne peut pas ouvrir d’éditeur d’événement. La réunion reste dans Minnis.</p><div class="go">${renderPill('Fermer', 'popx')}</div>`,
  calendarDateError: () =>
    `<h3>Vérifie la date et l’heure de la réunion.</h3><div class="go">${renderPill('Fermer', 'popx')}</div>`,
  clearData: () =>
    `<h3>Effacer toutes les données ?</h3><p>Tous les carnets, notes, tâches, réunions et réglages de cette installation seront supprimés. Cette action est irréversible.</p><p>Les sauvegardes exportées et les autres applications ne seront pas modifiées. Minnis se fermera. Rouvre-le pour repartir à zéro.</p><div class="go">${renderPill('Annuler', 'popx', 1)}${renderPill('Oui, tout effacer', 'clearDataOk')}</div>`,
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
