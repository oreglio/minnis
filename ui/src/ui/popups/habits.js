import { habitStreak } from '../../habits/habits.js';
import { dayNames } from '../../i18n/language.js';
import { readTextOf, renderInk } from '../../ink/strokes.js';
import { notebookName } from '../../notebooks/names.js';
import { activeNotebooks } from '../../notebooks/places.js';
import { isBeingRead } from '../../reading/convert.js';
import { shortDate } from '../../state/date-labels.js';
import { session } from '../../state/session.js';
import { state } from '../../state/store.js';
import { renderPill } from '../components.js';

export const moveHabitPopup = () => {
  return `<h3>${session.popup.how == 'm' ? 'Déplacer' : 'Copier'} dans quel carnet ?</h3><div class="go" style="flex-direction:column">${activeNotebooks()
    .filter(b => b.id != state.book)
    .map(b => renderPill(notebookName(b, 14), `hbmv|${b.id}|${session.popup.how}`))
    .join(
      '',
    )}${renderPill('Annuler', 'popx')}</div><div class="empty">${session.popup.how == 'm' ? 'Les jours cochés suivent.' : 'La copie repart d’une grille vide.'}</div>`;
};

export const habitTargetPopup = () => {
  const n = Object.keys(state.hab).length;
  return `<h3>Vers quel carnet ?</h3>${n > 1 ? `<div class="ps" style="margin-top:calc(8*var(--u))">${renderPill('Cette habitude', 'hball|', !session.popup.all)}${renderPill(`Toutes, ${n}`, 'hball|1', session.popup.all)}</div>` : ''}<div class="hbk">${activeNotebooks()
    .filter(b => b.id != state.book)
    .map(
      b =>
        `<div><b>${notebookName(b, 14)}</b>${renderPill('Copier', `hbmv|${b.id}|c`)}${renderPill('Déplacer', `hbmv|${b.id}|m`)}</div>`,
    )
    .join(
      '',
    )}</div><div class="empty">Déplacer garde les jours cochés. Copier repart d’une grille vide.</div><div class="go">${renderPill('Fermer', 'popx')}</div>`;
};

export const habitsPlacePopup = () => {
  return `<h3>Où ranger les habitudes ?</h3>${[
    ['', 'Masquées', 'Rien ne s’affiche. Celles déjà écrites sont gardées.'],
    ['1', 'Dans Tâches', 'Un bouton en haut, à côté de Tâches, Réunions et Notes.'],
    ['2', 'Onglet en bas', 'Un onglet à part. Chaque appareil a son choix.'],
  ]
    .map(
      ([k, t, x]) =>
        `<button class="kb ${k == (state.hbv ? (state.hbt ? '2' : '1') : '') ? 'on' : ''}" data-a="hbv|${k}"><b>${t}</b>${x}</button>`,
    )
    .join('')}<div class="go">${renderPill('Fermer', 'popx')}</div>`;
};

export const habitPopup = () => {
  const h = state.hab[session.popup.id],
    n = habitStreak(h),
    k = h.days.join('');
  return `<h3>Habitude <span>${n ? `${n} de suite` : ''}</span></h3><div class="ps" style="align-items:center;margin-top:calc(8*var(--u))">${renderInk(h, 24)}<span class="ps" style="margin-left:auto">${activeNotebooks().length > 1 ? renderPill('Autre carnet ▾', 'hbto|' + h.id) : ''}${renderPill(session.wantedReading?.l.has(h.id) ? 'Lecture…' : 'Aa', 'txm|' + h.id, !!readTextOf(h))}${renderPill('Réécrire', 'rew|' + h.id)}</span></div>${
    readTextOf(h)
      ? `<div class="orig">Original<span>${renderInk(
          {
            e: h.e,
          },
          16,
        )}</span>${renderPill('Corriger', 'txe|' + h.id)}</div>`
      : isBeingRead(h)
        ? '<div class="orig">Lecture…</div>'
        : ''
  }<div class="lab"><b>Quels jours</b></div><div class="hbd">${[1, 2, 3, 4, 5, 6, 0].map(i => renderPill(dayNames[i].replace('.', ''), `hday|${h.id}|${i}`, h.days.includes(i))).join('')}</div><div class="ps" style="margin-top:calc(5*var(--u))">${[
    ['Tous les jours', '0123456'],
    ['Du lundi au vendredi', '12345'],
  ]
    .map(([t, v]) => renderPill(t, `hdays|${h.id}|${v}`, k == v))
    .join(
      '',
    )}</div><div class="lab"><b>Période</b></div><div class="ps">${renderPill('Début : ' + shortDate(h.from) + ' ▾', 'dpick|hf|' + h.id)}${renderPill(h.to ? 'Fin : ' + shortDate(h.to) + ' ▾' : 'Choisir une fin', 'dpick|ht|' + h.id)}${renderPill('Sans fin', 'hto|' + h.id, !h.to)}</div><div class="go">${renderPill('Supprimer', 'hbdel|' + h.id)}${renderPill('OK', 'popx', 1)}</div>`;
};
