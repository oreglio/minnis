import { renderInk } from '../../ink/strokes.js';
import { escapeHtml } from '../../lib/text.js';
import { notebookName } from '../../notebooks/names.js';
import { activeNotebooks } from '../../notebooks/places.js';
import { renderMonthPicker } from '../../settings/calendar.js';
import { session } from '../../state/session.js';
import { currentNotebook, state } from '../../state/store.js';
import { weekChoices, whenChoices, whenOf } from '../../tasks/schedule.js';
import { renderPill } from '../components.js';

export const dayPopup = () => {
  const i = session.popup.w == 'item' && state.items.find(x => x.id == session.popup.id),
    n = state.today,
    free = ['meet', 'hf', 'ht'].includes(session.popup.w),
    v = i
      ? i.due
      : session.popup.w == 'hf'
        ? state.hab[session.popup.id].from
        : session.popup.w == 'ht'
          ? state.hab[session.popup.id].to
          : session.popup.w == 'meet'
            ? state.meets.find(m => m.id == session.popup.id).d
            : session.popup.w == 'opt'
              ? session.lassoDraft.due
              : session.popup.w == 'iv'
                ? session.inboxChoice.due
                : session.popup.w == 'mv' && !session.movePicks.size && state.view[0] == 'day'
                  ? state.view[1]
                  : '';
  return `<h3>${session.popup.w == 'mv' ? (session.movePicks.size ? `Déplacer ${session.movePicks.size > 1 ? 'les ' + session.movePicks.size + ' lignes' : 'la ligne'} à quelle date ?` : 'Voir quel jour ?') : session.popup.w == 'hf' ? 'À partir de quel jour ?' : session.popup.w == 'ht' ? 'Jusqu’à quel jour ?' : session.popup.w == 'meet' ? 'Quel jour ?' : 'Quand ?'}</h3>${
    i
      ? `<div class="ps" style="margin-top:calc(8*var(--u))">${whenChoices(i.k)
          .map(([l, d]) =>
            renderPill(l, `setd|${i.id}|${d}`, whenOf(i) == d || (d == n && i.due && i.due < n && !i.done)),
          )
          .join('')}</div>`
      : free || (session.popup.w == 'mv' && !session.movePicks.size)
        ? ''
        : `<div class="ps" style="margin-top:calc(8*var(--u))">${weekChoices()
            .map(([l, d]) => renderPill(l, 'dset|' + d, v == d))
            .join('')}</div>`
  }${renderMonthPicker(session.popup.m, 'dset', v, free || (session.popup.w == 'mv' && !session.movePicks.size) ? '' : n)}<div class="go">${renderPill('Fermer', 'popx')}</div>`;
};

export const calendarTitlePopup = () => {
  const { id, v, pending } = session.popup;
  return `<h3>Titre de l’événement</h3>
    <div class="orig"><span>${renderInk(
      state.meets.find(m => m.id == id),
      18,
    )}</span></div>
    <label class="fld"><input id="calendarTitle" type="text" maxlength="300" value="${escapeHtml(v)}" autocomplete="off" aria-label="Titre de l’événement" placeholder="Saisis ou corrige le titre" required></label>
    ${pending ? '<p id="titleReading" role="status">Lecture du titre… Tu peux aussi le saisir.</p>' : ''}
    <p>Vérifie le titre, puis choisis ton agenda et enregistre dans Android.</p>
    <div class="go">${renderPill('Annuler', 'popx')}<button class="p on" data-a="calendarSend" ${v.trim() ? '' : 'disabled'}>Ouvrir l’éditeur d’agenda</button></div>`;
};

export const timePopup = () => {
  const m = state.meets.find(m => m.id == session.popup.id),
    [a, b] = (m.h || '').split(':'),
    G = n => `<div class="dg" style="grid-template-columns:repeat(${n},1fr)">`;
  return `<h3>À quelle heure ? <span>${m.h || ''}</span></h3>${G(2)}${renderPill('Toute la journée', 'hset|day', !!m.allDay)}${renderPill('Sans heure', 'hset|x', !m.allDay && !m.h)}</div>${G(8)}${Array.from(
    {
      length: 16,
    },
    (_, i) => String(i + 6).padStart(2, '0'),
  )
    .map(x => renderPill(+x + ' h', 'hset|h|' + x, x == a))
    .join(
      '',
    )}</div>${G(6)}${renderPill('−5', 'hset|s|-5')}${['00', '15', '30', '45'].map(x => renderPill(':' + x, 'hset|m|' + x, x == b)).join('')}${renderPill('+5', 'hset|s|5')}</div><div class="go">${renderPill('Fermer', 'popx', !!m.h)}</div>`;
};

// CalendarContract.Calendars.CAL_ACCESS_* describes the account, not our app permission.
const calendarAccess = level => {
  if (level == 500) return 'Android : contributeur · ajout possible';
  if (level == 600) return 'Android : éditeur · ajout et modification possibles';
  if (level == 700 || level == 800) return 'Android : propriétaire ou administrateur · ajout possible';
  if (level === 0) return 'Android : aucun accès · pas d’ajout';
  if ([100, 200].includes(level)) return 'Android : lecture seule · pas d’ajout';
  if ([300, 400].includes(level)) return 'Android : accès limité · pas d’ajout';
  return 'Android : droits inconnus';
};

export const calendarsPopup = () => {
  const { l, status } = session.popup,
    message = {
      denied:
        'Accès à l’agenda refusé. Tu peux l’autoriser dans les réglages Android, à Applications puis Minnis.',
      unavailable: 'Service d’agenda Android indisponible. Les réunions sont conservées.',
      empty: 'Android ne partage aucun agenda avec Minnis.',
      missing: 'Un agenda lié est absent. Réessaie ou choisis « Non affiché » pour le délier.',
      choose: 'Choisis un carnet pour chaque agenda à afficher.',
      ok: 'Lecture réussie. Réunions mises à jour.',
      none: 'Lecture réussie. Aucun événement sur cette période.',
    }[status];
  return `<h3>Mes agendas <span>les 30 prochains jours</span></h3>
    <p>${l.length ? 'Minnis demande un accès en écriture uniquement pour une suppression confirmée. La synchronisation vers Outlook dépend de l’agenda.' : 'Lecture seule. Les agendas privés de Daily ne sont pas accessibles.'}</p>
    <div class="lab"><b>Carnet ouvert</b> · <span class="raw">${notebookName(currentNotebook())}</span></div>
    <p role="status">${message}</p>
    ${state.agAt ? `<div class="lab"><b>Dernière lecture réussie</b> <time>${new Date(state.agAt).toLocaleString()}</time></div>` : ''}
    <div class="go">${renderPill(status == 'denied' ? 'Réessayer' : 'Synchroniser maintenant', 'ag')}${renderPill('Fermer', 'popx', 1)}</div>
    ${l
      .map(a => {
        const name = a.missing ? 'Agenda indisponible' : escapeHtml(a.name),
          account = a.account && a.account != a.name ? ' / ' + escapeHtml(a.account) : '',
          books = a.missing ? [] : activeNotebooks();
        const count =
          a.count == null
            ? ''
            : `<b class="read-count">${a.count} événement${a.count == 1 ? '' : 's'} lu${a.count == 1 ? '' : 's'}</b>`;
        return `<div class="lab" style="overflow-wrap:anywhere"><span class="${a.missing ? '' : 'raw'}"><b>${name}</b>${account}</span> ${count}</div><div class="calendar-access">${calendarAccess(a.access)}</div><div class="ps">${renderPill('Non affiché', `agset|${a.id}|`, !state.ag?.[a.id])}${books
          .map(b => renderPill(notebookName(b, 11), `agset|${a.id}|${b.id}`, state.ag?.[a.id] == b.id))
          .join('')}</div>`;
      })
      .join('')}`;
};

export const notebookDatePopup = () => {
  const b = currentNotebook();
  return `<h3>${session.popup.w == 'from' ? 'Début' : 'Fin'} du carnet<span>${session.popup.e || ''}</span></h3>${renderMonthPicker(session.popup.m, 'bset', b[session.popup.w])}<div class="go">${session.popup.w == 'from' ? renderPill('Aujourd’hui', 'bset|' + state.today) : ''}${renderPill('Fermer', 'popx')}</div>`;
};
