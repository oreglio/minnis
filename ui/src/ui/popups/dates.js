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

export const timePopup = () => {
  const m = state.meets.find(m => m.id == session.popup.id),
    [a, b] = (m.h || '').split(':'),
    G = n => `<div class="dg" style="grid-template-columns:repeat(${n},1fr)">`;
  return `<h3>À quelle heure ? <span>${m.h || ''}</span></h3>${G(8)}${Array.from(
    {
      length: 16,
    },
    (_, i) => String(i + 6).padStart(2, '0'),
  )
    .map(x => renderPill(+x + ' h', 'hset|h|' + x, x == a))
    .join(
      '',
    )}</div>${G(6)}${renderPill('−5', 'hset|s|-5')}${['00', '15', '30', '45'].map(x => renderPill(':' + x, 'hset|m|' + x, x == b)).join('')}${renderPill('+5', 'hset|s|5')}</div><div class="go">${m.h ? renderPill('Sans heure', 'hset|x') : ''}${renderPill('Fermer', 'popx', !!m.h)}</div>`;
};

export const calendarsPopup = () => {
  return `<h3>Mes agendas <span>les 30 prochains jours</span></h3>${
    session.popup.l
      .map(
        a =>
          `<div class="lab"><b>${escapeHtml(a.name)}</b>${a.account && a.account != a.name ? ' / ' + escapeHtml(a.account) : ''}</div><div class="ps">${renderPill('Non affiché', `agset|${a.id}|`, !state.ag?.[a.id])}${activeNotebooks()
            .map(b => renderPill(notebookName(b, 11), `agset|${a.id}|${b.id}`, state.ag?.[a.id] == b.id))
            .join('')}</div>`,
      )
      .join('') ||
    '<div class="empty">Aucun agenda sur la tablette. Ajoute ton compte dans les réglages Android, ouvre Google Agenda une fois, puis reviens ici.</div>'
  }<div class="go">${renderPill('Fermer', 'popx', 1)}</div>`;
};

export const notebookDatePopup = () => {
  const b = currentNotebook();
  return `<h3>${session.popup.w == 'from' ? 'Début' : 'Fin'} du carnet<span>${session.popup.e || ''}</span></h3>${renderMonthPicker(session.popup.m, 'bset', b[session.popup.w])}<div class="go">${session.popup.w == 'from' ? renderPill('Aujourd’hui', 'bset|' + state.today) : ''}${renderPill('Fermer', 'popx')}</div>`;
};
