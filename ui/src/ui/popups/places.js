import { applyCase, readTextOf, renderStroke } from '../../ink/strokes.js';
import { addDays } from '../../lib/dates.js';
import { escapeHtml } from '../../lib/text.js';
import { placeLabel } from '../../notebooks/names.js';
import { activePlaces, showsProjects } from '../../notebooks/places.js';
import { isWeekTitle } from '../../notebooks/weeks.js';
import { native } from '../../platform/env.js';
import { titleText } from '../../reading/title.js';
import { shortDay, shortDayAndMonth, weekLabel } from '../../state/date-labels.js';
import { session } from '../../state/session.js';
import { state } from '../../state/store.js';
import { renderPill } from '../components.js';

export const archivePlacePopup = () => {
  const n = state.items.filter(i => i.place == session.popup.k && !i.done).length,
    o = activePlaces('B').find(b => b != session.popup.k);
  return `<h3>Archiver ${placeLabel(session.popup.k)} ?</h3><div class="empty">${n} ligne${n > 1 ? 's' : ''} encore ouverte${n > 1 ? 's' : ''} dedans.</div><div class="go" style="flex-direction:column">${renderPill('Les garder actives, dans ' + placeLabel(o), 'archgo|' + o, 1)}${renderPill('Les archiver avec', 'archgo|')}${renderPill('Annuler', 'popx')}</div>`;
};

export const deletePlacesPopup = () => {
  const l = session.popup.l,
    x = state.items.filter(i => l.includes(i.place)).length,
    m = state.meets.filter(i => l.includes(i.place)).length;
  return `<h3>${l.length > 1 ? `Supprimer ${l.join(', ')} ?` : `Supprimer ${placeLabel(l[0])} ?`}</h3><div class="empty">${x} ligne${x > 1 ? 's' : ''} et les notes libres seront supprimées avec.${m ? `<br>${m} réunion${m > 1 ? 's' : ''} gardée${m > 1 ? 's' : ''}, sans projet.` : ''}</div><div class="go">${renderPill('Annuler', 'popx')}${renderPill('Supprimer', 'hdelok', 1)}</div>`;
};

export const placePickerPopup = () => {
  const col = (t, c, n) =>
    `<div><h3>${t}</h3>${activePlaces(c)
      .map(k => renderPill(placeLabel(k), 'choose|' + k, session.popup.v == k))
      .join('')}${renderPill(n, 'name|+' + c)}</div>`;
  return `<div class="two">${showsProjects() ? col('Projets', 'P', '+ Nouveau projet') : ''}${session.popup.f[0] == 'meet' || session.popup.f[0] == 'mfil' ? '<div></div>' : col('Backlog', 'B', '+ Nouvelle liste')}</div><div class="go">${renderPill(['filt', 'nfil', 'mfil'].includes(session.popup.f[0]) ? 'Partout' : 'Sans projet', 'choose|')}${renderPill('Fermer', 'popx')}</div>`;
};

const nameZone = label =>
  `<svg class="zone" data-name="1" viewBox="0 0 320 56" role="img" aria-label="${label}" style="margin-top:calc(6*var(--u))"><rect x=".5" y=".5" width="319" height="55" rx="4" fill="#fff" stroke="#9a9a9a"/>${session.popup.e.map(renderStroke).join('')}</svg>`;
// The ink stays above, to be completed or erased; its text is shown here
const titleReading = p => {
  if (!p.asText || !p.e.length) return '';
  const text = titleText(p);
  if (text) return `<b class="raw">${escapeHtml(applyCase(text))}</b>`;
  return { wait: 'Lecture…', none: 'Pas réussi à lire. Ton écriture reste.' }[p.reading] || '';
};
// Aa here is for this title alone: the pen keeps its own setting
const weekTitlePopup = () => {
  const { k, asText } = session.popup,
    m = k.slice(1),
    end = addDays(m, 6);
  return `<h3>Titre de ${weekLabel(m)}<span>${shortDay(m)} au ${shortDayAndMonth(end)}</span></h3>${nameZone('Écrire le titre')}${native?.reader() == 'ready' ? `<div class="rd">${titleReading(session.popup)}</div>` : ''}<div class="go">${native?.reader() == 'ready' ? renderPill('Aa', 'nameaa', asText) : ''}${renderPill('Annuler', 'popx')}${renderPill('Effacer', 'nameclr')}${readTextOf(state.names[k] || {}) ? renderPill('Corriger', 'namefix') : ''}${renderPill('Enregistrer', 'nameok', 1)}</div>`;
};
export const namePopup = () => {
  if (isWeekTitle(session.popup.k)) return weekTitlePopup();
  return `<h3>${
    session.popup.k[0] == '+'
      ? {
          P: 'Nouveau projet',
          B: 'Nouvelle liste',
          C: 'Nouveau carnet',
          K: 'Nouveau carnet, la suite',
          D: 'Copie du carnet',
          E: 'Nouveau carnet, mêmes projets',
        }[session.popup.k[1]]
      : session.popup.k[0] == 'C'
        ? 'Renommer le carnet'
        : 'Renommer ' + session.popup.k
  }<span>Écris son nom</span></h3>${session.popup.k[1] == 'K' ? '<div class="empty">Il reprend les tâches ouvertes, les décisions en cours, les réunions à venir, les projets et les listes. L’ancien est archivé.</div>' : ''}${nameZone('Écrire le nom')}<div class="go">${renderPill('Annuler', 'popx')}${renderPill('Effacer', 'nameclr')}${renderPill('Enregistrer', 'nameok', 1)}</div>`;
};
