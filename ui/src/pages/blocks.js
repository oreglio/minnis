import { longDayNames } from '../i18n/language.js';
import { boundsOf, renderInk, renderStroke, resolveInk } from '../ink/strokes.js';
import { renderEmptyLine } from '../ink/zones.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { shownPlaces } from '../notebooks/places.js';
import { PAGE_WIDTH } from '../platform/env.js';
import { longDate, longDayAndMonth, shortDay, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { inboxHere, openPlaceTasks, recentNotes, sortTasks, tasksOfDay } from '../tasks/queries.js';
import { dropHereButton, renderPaged, renderTaskRow } from '../tasks/rows.js';
import { postponedLabel } from '../tasks/schedule.js';
import { goTo, renderHeader, renderPill } from '../ui/components.js';

// The pieces Home and Today are made of. Each one draws itself; the page decides on the room it gets.

const undo = ' &nbsp;<button data-a="undo"><b>Annuler</b></button>';
export const homeHeader = () =>
  renderHeader(
    '',
    'Accueil',
    `${session.message || longDayAndMonth(state.today)}${session.message && !/^Écris/.test(session.message) ? undo : ''}`,
  );
export const todayHeader = (done, total) => {
  const d = state.today;
  return renderHeader(
    `${weekLabel(d)} / ${longDate(d).toUpperCase()}`,
    'Aujourd’hui',
    session.message
      ? session.message + undo
      : `${longDayNames[parseDate(d).getDay()]} / ${done} faite${done > 1 ? 's' : ''} sur ${total}`,
  );
};
export const quickNote = () => {
  const n = inboxHere().length;
  return `<h3>Noter vite <span style="margin-left:auto">${n ? `<button class="more" data-a="go|inbox|"><b>À ranger : ${n} ›</b></button>` : 'à ranger plus tard'}</span></h3><div class="qk"><svg class="zone" data-new="q||" viewBox="0 0 ${PAGE_WIDTH - 58} 30" role="img" aria-label="Écrire une note rapide"><rect width="${PAGE_WIDTH - 58}" height="30" fill="#fff" fill-opacity="0"/></svg><button class="p on" data-a="keepq">Garder</button></div>`;
};
export const nowRow = ({ b, x, m, i }, wide) => {
  const o = m || i,
    go = `jump|${b.id}|${m ? 'meet' : 'item'}|${o.id}`,
    late = i && !i.done && i.due < state.today;
  return `<div class="row hm${wide ? ' hmh' : ''} ${i?.done ? 'done' : ''}">${m ? `<button data-a="${go}"><b>${m.h || '—'}</b></button>` : `<button data-a="xchk|${b.id}|${i.id}" aria-label="Fait"><span class="bx t ${i.done ? 'on' : ''}">${i.done ? '✓' : ''}</span></button>`}<button class="ik" data-a="${go}" aria-label="Ouvrir">${renderInk(m || resolveInk(x, i))}</button><span class="mt">${late ? `<span class="re">${postponedLabel(i)}</span>` : ''}${i?.pri ? '<b>priorité</b>' : ''}</span></div>`;
};
export const resumeCards = () => {
  const notes = recentNotes();
  return notes.length
    ? `<h3>Reprendre <span>tes dernières notes</span></h3><div class="cards c3">${notes
        .map(c => {
          const b = boundsOf(c.e),
            w = Math.max(b[2], 150);
          return `<button class="card" data-a="jump|${c.b.id}|note|${c.k}~${c.pg}"><span><b class="ct1">${c.t}</b>${c.pg > 1 ? `<em>p. ${c.pg}</em>` : ''}</span><svg viewBox="${b[0]} ${b[1]} ${w} ${Math.min(Math.max(b[3], w * 0.4), w * 0.45)}" preserveAspectRatio="xMinYMin meet" aria-hidden="true">${c.e.map(renderStroke).join('')}</svg></button>`;
        })
        .join('')}</div>`
    : '';
};
export const weekStrip = () => {
  const d = state.today;
  return `<div class="strip">${[0, 1, 2, 3, 4, 5, 6]
    .map(i => addDays(mondayOf(d), i))
    .map(x => {
      const t = x < d ? 0 : tasksOfDay(x).filter(i => !i.done).length,
        r = state.meets.filter(m => m.d == x).length;
      return `<button class="p ${x == d ? 'on' : ''}" data-a="${goTo('day', x)}">${shortDay(x)}<small>${x < d ? 'passé' : [t && t + ' à faire', r && r + ' réu.'].filter(Boolean).join(', ') || 'libre'}</small></button>`;
    })
    .join('')}</div>`;
};
export const lateBox = (list, lines) => {
  const open = list.filter(i => !i.done).length;
  return `<section class="late"><header><b>${open ? `${open} reportée${open > 1 ? 's' : ''}` : 'Reportées, tout est fait'}</b>${open ? renderPill('Tout garder', 'keepall') + renderPill('Trier ›', goTo('tri', ''), 1) : ''}</header>${renderPaged(list, lines, i => renderTaskRow(i))}</section>`;
};
export const priorityBox = (list, lines) =>
  `<section class="pr3"><b>Mes priorités ${dropHereButton(1)}</b>${list.map(i => renderTaskRow(i)).join('')}${Array(
    Math.max(0, lines - list.length),
  )
    .fill(renderEmptyLine('p', state.today, '', PAGE_WIDTH - 40))
    .join('')}</section>`;
export const projectCards = () =>
  `<h3>Projets <span>la prochaine action de chacun</span></h3><div class="pj">${shownPlaces('P')
    .map(c => [
      c,
      sortTasks(
        openPlaceTasks().filter(i => i.place == c && !i.done),
        'pl|' + c,
      ),
    ])
    .sort((a, b) => (b[1].length > 0) - (a[1].length > 0) || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(
      ([c, t]) =>
        `<button data-a="${goTo('proj', c)}" aria-label="Projet ${c}"><span><b>${c}</b>${t.length} ouverte${t.length > 1 ? 's' : ''}</span>${t[0] ? renderInk(t[0], 15) : '<span>Rien d’ouvert</span>'}</button>`,
    )
    .join('')}</div>`;
export const weekLink = (left, w) =>
  left ? `<button class="more" data-a="${goTo('week', w)}">Semaine : ${left} ›</button>` : '';
