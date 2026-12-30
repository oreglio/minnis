import { notebookName } from '../../notebooks/names.js';
import { activeNotebooks } from '../../notebooks/places.js';
import { remote } from '../../platform/env.js';
import { session } from '../../state/session.js';
import { state } from '../../state/store.js';
import { notebookCount } from '../../tasks/queries.js';
import { renderPill } from '../components.js';

export const duplicatePopup = () => {
  return `<h3>Dupliquer ${notebookName(
    state.books.find(b => b.id == session.popup.k),
    14,
  )}</h3><div class="empty">L’original ne change pas.</div><div class="go" style="flex-direction:column">${renderPill('Tout copier : tâches, notes, réunions', 'name|+D' + session.popup.k, 1)}${renderPill('Seulement les projets et les listes, vides', 'name|+E' + session.popup.k)}${renderPill('Annuler', 'popx')}</div>`;
};

export const moveToNotebookPopup = () => {
  return `<h3>Déplacer dans quel carnet ?</h3><div class="go" style="flex-direction:column">${state.books
    .filter(b => b.id != state.book && !b.arch)
    .map(b => renderPill(notebookName(b, 14), 'mvgo|' + b.id))
    .join('')}${renderPill('Annuler', 'popx')}</div>`;
};

export const notebooksPopup = () => {
  return `<h3>Carnets</h3>${activeNotebooks()
    .map(
      b =>
        `<button class="bkl ${b.id == state.book ? 'on' : ''}" data-a="bkgo|${b.id}" ${b.pend ? 'disabled' : ''}><b>${notebookName(b, 15)}</b><small>${b.pend ? 'en attente' : b.id == state.book ? 'ouvert' : notebookCount(b)}</small></button>`,
    )
    .join(
      '',
    )}<div class="ps">${remote && !remote.canRequest ? '' : renderPill('+ Nouveau carnet', remote ? 'radd|b' : 'name|+C')}${renderPill('Gérer', 'go|books|')}</div>`;
};
