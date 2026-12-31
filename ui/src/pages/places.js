import { renderInk } from '../ink/strokes.js';
import { fullPageLink, lineCount, renderZone } from '../ink/zones.js';
import { placeName } from '../notebooks/names.js';
import { activePlaces, allPlaces, showsProjects } from '../notebooks/places.js';
import { nameTextButtons } from '../reading/convert.js';
import { shortDay } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { isShownInLists, sortTasks } from '../tasks/queries.js';
import { renderMeetingRow, renderPaged, renderSection, renderTaskRow } from '../tasks/rows.js';
import { goTo, renderHeader, renderPill, selectedPlaces } from '../ui/components.js';

export const placesPages = {
  bl(k) {
    const pl = i => i.k == 't' && (i.due || i.w),
      l = sortTasks(
        state.items.filter(i => i.place == k && (state.names[k].arch || (isShownInLists(i) && !pl(i)))),
      ),
      P = state.names[k].arch
        ? []
        : sortTasks(state.items.filter(i => i.place == k && isShownInLists(i) && pl(i))),
      po = P.filter(i => !i.done).length,
      // Already planned: visible at the bottom, in grey, without mixing with what is waiting
      n = Math.max(4, Math.floor(400 / state.rh) - (P.length ? Math.min(P.length, 4) + 2 : 0)),
      two = !!state.b2,
      q = two ? 2 * n : n,
      o = two
        ? {
            half: 1,
            nop: 1,
          }
        : {
            day: 1,
            plan: 1,
            nop: 1,
          },
      h = state.names[k].arch
        ? renderPaged(l, q, i => renderTaskRow(i, o))
        : renderSection(
            l,
            q - 1,
            i => renderTaskRow(i, o),
            't',
            '',
            k,
            two ? 175 : undefined,
            Math.max(1, q - l.length),
            1,
          );
    return (
      renderHeader(
        `BACKLOG ${k}`,
        placeName(k, 28),
        session.message
          ? session.message + ' &nbsp;<button data-a="undo"><b>Annuler</b></button>'
          : `${l.filter(i => !i.done).length} en attente, sans date${po ? `, et ${po} planifiée${po > 1 ? 's' : ''} plus bas` : ''}`,
        state.names[k].arch
          ? renderPill('Rouvrir', 'unarch|' + k) + renderPill('Supprimer', 'hdel|' + k)
          : (k[0] == 'P' || activePlaces('B').length > 1 ? renderPill('Archiver', 'arch|' + k) : '') +
              nameTextButtons(k) +
              renderPill('Renommer', 'name|' + k),
      ) +
      `<h3>Liste <button class="more" style="margin-left:auto" data-a="cfg|b2|${two ? '' : 1}">${two ? 'Sur 1 colonne' : 'Sur 2 colonnes'}</button></h3>${two ? `<div class="b2" style="--n:${Math.max(n, Math.ceil((h.match(/<div class="row/g) || []).length / 2))}">${h}</div>` : h}${
        P.length
          ? `<div class="plf"><h3>Déjà planifiées ${po > 1 ? `<button class="more" style="margin-left:auto" data-a="unall|${k}">Tout déplanifier</button>` : ''}</h3>${renderPaged(
              P,
              4,
              i =>
                renderTaskRow(i, {
                  day: 1,
                  nop: 1,
                  un: 1,
                }),
            )}</div>`
          : ''
      }`
    );
  },
  // All the lists, or all the projects: a tap opens, the circle selects to act on several
  hub(v) {
    const c = v[0],
      Z = !!v[1],
      B = c == 'B',
      all = allPlaces(c),
      K = all.filter(k => !!state.names[k].arch == Z),
      d = state.today,
      ro = currentNotebook().arch,
      sl = ro ? [] : K.filter(k => selectedPlaces.has(k)),
      n = sl.length,
      arc = all.length - activePlaces(c).length,
      e = B ? 'e' : '';
    let tot = 0;
    const L = K.map(k => {
      const t = sortTasks(state.items.filter(i => i.place == k && i.k == 't' && !i.done)),
        pl = t.filter(i => i.due || i.w).length,
        lt = t.filter(i => i.due && i.due < d).length;
      tot += t.length;
      return {
        id: k,
        k,
        t,
        pl,
        lt,
      };
    });
    const line = ({ k, t, pl, lt }) =>
      `<div class="hb${selectedPlaces.has(k) ? ' sel' : ''}"><button data-a="${goTo(B ? 'bl' : 'proj', k)}"><span class="p" style="pointer-events:none">${k}</span></button><button class="hn" data-a="${goTo(B ? 'bl' : 'proj', k)}"><b>${placeName(k, 18)}</b><span class="nx">${Z ? `archivé${e} ${shortDay(state.names[k].arch)}` : t[0] ? '<span>Ensuite :</span> ' + renderInk(t[0], 11) : 'Rien d’ouvert'}</span></button><span class="hc"><b>${t.length} ouverte${t.length > 1 ? 's' : ''}</b><br>${(!Z && [pl && pl + ' planifiée' + (pl > 1 ? 's' : ''), lt && lt + ' en retard'].filter(Boolean).join(', ')) || '&nbsp;'}</span>${ro ? '' : `<button class="hd" data-a="hsel|${k}" aria-label="Sélectionner"><span class="dot"></span></button>`}</div>`;
    return (
      renderHeader(
        'TOUT AU MÊME ENDROIT',
        Z ? (B ? 'Listes archivées' : 'Projets archivés') : B ? 'Backlog' : 'Projets',
        session.message
          ? session.message + ' &nbsp;<button data-a="undo"><b>Annuler</b></button>'
          : Z
            ? 'Touche un rond pour rouvrir ou supprimer'
            : `${K.length} ${B ? 'liste' : 'projet'}${K.length > 1 ? 's' : ''}, ${tot} tâche${tot > 1 ? 's' : ''} ouverte${tot > 1 ? 's' : ''}`,
        showsProjects() || !B ? renderPill('Backlog', 'hub|B', B) + renderPill('Projets', 'hub|P', !B) : '',
      ) +
      `<div class="hub">${renderPaged(L, 9, line) || '<div class="empty">Rien ici.</div>'}</div><div class="ps" style="margin-top:calc(9*var(--u))">${Z ? renderPill('‹ ' + (B ? 'Backlog' : 'Projets'), 'hub|' + c) : (ro ? '' : renderPill(B ? '+ Nouvelle liste' : '+ Nouveau projet', 'name|+' + c)) + (arc ? renderPill(`Archives ${arc} ›`, 'hub|' + c + 'a') : '')}</div>` +
      (n
        ? `<div class="bar"><div class="ps"><span class="ct">${n} choisi${e}${n > 1 ? 's' : ''}</span>${Z ? renderPill('Rouvrir', 'hopen') + renderPill('Supprimer', 'hdel') : (n == 1 ? renderPill('Renommer', 'name|' + sl[0]) : renderPill('Regrouper dans ' + sl[0], 'hmerge')) + (B && n == K.length ? '' : renderPill('Archiver', 'harch'))}${renderPill('Annuler', 'hsel|', 0, 'end')}</div></div>`
        : '')
    );
  },
  proj(k) {
    const ar = state.names[k].arch,
      a = state.items.filter(i => i.place == k && (state.names[k].arch || isShownInLists(i))),
      t = sortTasks(a.filter(i => i.k == 't')),
      d = a.filter(i => i.k != 't'),
      ms = state.meets.filter(m => m.place == k),
      o = t.filter(i => !i.done).length;
    return (
      renderHeader(
        `PROJET ${k}`,
        placeName(k, 28),
        `${o} tâche${o > 1 ? 's' : ''} ouverte${o > 1 ? 's' : ''}${state.names[k].arch ? ', archivé' : ''}`,
        state.names[k].arch
          ? renderPill('Rouvrir', 'unarch|' + k) + renderPill('Supprimer', 'hdel|' + k)
          : (k[0] == 'P' || activePlaces('B').length > 1 ? renderPill('Archiver', 'arch|' + k) : '') +
              nameTextButtons(k) +
              renderPill('Renommer', 'name|' + k),
      ) +
      `<h3>Tâches</h3>${
        ar
          ? renderPaged(t, 6, i =>
              renderTaskRow(i, {
                day: 1,
                plan: 1,
                nop: 1,
              }),
            )
          : renderSection(
              t,
              6,
              i =>
                renderTaskRow(i, {
                  day: 1,
                  plan: 1,
                  nop: 1,
                }),
              't',
              '',
              k,
            )
      }<div class="duo"><div><h3>Décisions</h3>${
        ar
          ? renderPaged(
              d.filter(i => i.k == 'd'),
              3,
              i =>
                renderTaskRow(i, {
                  half: 1,
                  nop: 1,
                }),
            )
          : renderSection(
              d.filter(i => i.k == 'd'),
              3,
              i =>
                renderTaskRow(i, {
                  half: 1,
                  nop: 1,
                }),
              'd',
              state.today,
              k,
              190,
            )
      }</div><div><h3>Notes</h3>${
        ar
          ? renderPaged(
              d.filter(i => i.k == 'n'),
              3,
              i =>
                renderTaskRow(i, {
                  half: 1,
                  nop: 1,
                }),
            )
          : renderSection(
              d.filter(i => i.k == 'n'),
              3,
              i =>
                renderTaskRow(i, {
                  half: 1,
                  nop: 1,
                }),
              'n',
              state.today,
              k,
              160,
            )
      }</div></div><h3>Réunions</h3>${ar ? renderPaged(ms, 4, m => renderMeetingRow(m, 1)) || '<div class="empty">Aucune réunion.</div>' : renderSection(ms, 4, m => renderMeetingRow(m, 2), 'm', state.today, k)}<h3>Notes libres <button style="margin-left:auto" class="more" data-a="pnotes|${k}">Toutes ses notes ›</button>${fullPageLink(k)}</h3>${renderZone(k, Math.max(66, 388 - state.rh * (Math.min(t.length, 6) + Math.max(...['d', 'n'].map(x => Math.min(3, d.filter(i => i.k == x).length))) + (ar ? Math.max(1, Math.min(ms.length, 4)) : Math.min(ms.length, 4) + lineCount('m', state.today, k)) + lineCount('t', '', k) + Math.max(lineCount('d', state.today, k), lineCount('n', state.today, k))) - 22))}`
    );
  },
};
