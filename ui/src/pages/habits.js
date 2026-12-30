import {
  habitTotals,
  habitsBetween,
  habitsForGrid,
  hasHabitTab,
  nextHabitDay,
  nextHabitLabel,
} from '../habits/habits.js';
import { habitCell, habitMonth, habitNameButton, habitWeekHead } from '../habits/view.js';
import { monthNames } from '../i18n/language.js';
import { renderInk } from '../ink/strokes.js';
import { renderEmptyLine } from '../ink/zones.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { activeNotebooks } from '../notebooks/places.js';
import { remote } from '../platform/env.js';
import { shortDate, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { goTo, renderHeader, renderPill, viewTabs } from '../ui/components.js';

export const habitsPages = {
  hab(a) {
    const T = state.today,
      wk0 = a[0] != 'm',
      f = a.slice(1) || mondayOf(T),
      end = wk0 ? addDays(f, 6) : addDays(addDays(f, 32).slice(0, 8) + '01', -1),
      l = habitsForGrid(f, end),
      ed = !remote && !currentNotebook().arch,
      can = !currentNotebook().arch && !session.habitSelection,
      n = wk0 ? 10 : 6,
      pg = Math.max(1, Math.ceil((l.length + (wk0 && can ? 1 : 0)) / n)),
      p = Math.min(session.habitPage, pg - 1),
      q = l.slice(p * n, p * n + n),
      td = habitsBetween(T),
      dn = td.filter(h => h.log[T]).length,
      mv = k =>
        goTo('hab', wk0 ? 'w' + addDays(f, 7 * k) : 'm' + addDays(f, k > 0 ? 32 : -1).slice(0, 8) + '01');
    const D7 = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(f, i));
    return (
      renderHeader(
        state.hbv && !hasHabitTab() ? '' : 'TOUT AU MÊME ENDROIT',
        'Habitudes',
        td.length
          ? `${dn} faite${dn > 1 ? 's' : ''} sur ${td.length} aujourd’hui`
          : 'Rien de prévu aujourd’hui',
        viewTabs('hab') +
          (ed && (l.length || session.habitSelection)
            ? renderPill(
                session.habitSelection ? 'Terminer' : 'Déplacer',
                'hbs',
                !!session.habitSelection,
                'ed',
              )
            : ''),
      ) +
      `<div class="ps flt" style="margin-top:calc(9*var(--u));align-items:center">${renderPill('Semaine', goTo('hab', 'w' + (wk0 ? f : mondayOf(f <= T && T <= end ? T : f))), wk0)}${renderPill('Mois', goTo('hab', 'm' + (wk0 ? (f <= T && T <= end ? T : f).slice(0, 8) + '01' : f)), !wk0)}<span class="hnv">${renderPill('‹', mv(-1))}<b>${wk0 ? 'Semaine ' + weekLabel(f) : monthNames[parseDate(f).getMonth()][0].toUpperCase() + monthNames[parseDate(f).getMonth()].slice(1) + ' ' + f.slice(0, 4)}</b>${renderPill('›', mv(1))}</span><span class="seg" role="group" aria-label="Forme">${renderPill('Carrés', 'hbf|', state.hbf != 'c')}${renderPill('Cercles', 'hbf|c', state.hbf == 'c')}</span></div>` +
      (wk0
        ? `<div class="hwk ${session.habitSelection ? 'hsl' : ''}">${l.length ? `<div class="hbh7 hbr"><span></span>${habitWeekHead(f)}<span></span></div>` : ''}${q
            .map(h => {
              const [x, t] = habitTotals(h, f, end);
              return `<div class="hbr ${session.habitSelection?.has(h.id) ? 'sel' : ''}">${habitNameButton(h)}${renderInk(h, 18)}</button>${t ? D7.map(d => habitCell(h, d)).join('') + `<span>${x} / ${t}</span>` : `<span class="hnx">${nextHabitDay(h) ? `Prochaine fois <b>${shortDate(nextHabitDay(h))}</b>` : 'Aucun jour prévu'}</span>`}</div>`;
            })
            .join(
              '',
            )}${can && p == pg - 1 ? renderEmptyLine('h', '', '') : ''}</div>${!l.length ? '<div class="empty">Écris une habitude sur la ligne, puis choisis ses jours.</div>' : ''}`
        : `<div class="hbs ${session.habitSelection ? 'hsl' : ''}">${
            q
              .map(h => {
                const [x, t] = habitTotals(h, f, end);
                return `<section class="${session.habitSelection?.has(h.id) ? 'sel' : ''}">${habitNameButton(h)}${renderInk(h, 15)}<span>${t ? x + ' / ' + t : nextHabitLabel(h)}</span></button>${habitMonth(h, f)}</section>`;
              })
              .join('') || '<div class="empty">Aucune habitude ce mois-ci.</div>'
          }</div>`) +
      (pg > 1 || session.habitSelection
        ? `<div class="bar" style="height:calc(26*var(--u))">${!session.habitSelection ? '' : `<div class="ps hba">${session.habitSelection.size ? `<b class="ct">${session.habitSelection.size}${pg > 1 ? '' : ` sélectionnée${session.habitSelection.size > 1 ? 's' : ''}`}</b>${renderPill('✕', 'hbno')}${activeNotebooks().length > 1 ? renderPill('Copier ▾', 'hbmp|c') + renderPill('Déplacer ▾', 'hbmp|m') : ''}${renderPill('Aa', 'hbtx')}${renderPill('Supprimer', 'hbdm')}` : `<span class="ct">Touche les habitudes à choisir</span>${renderPill('Tout sélectionner', 'hbal|' + l.map(h => h.id))}`}</div>`}${pg > 1 ? `<div class="ps pgn">${renderPill('‹', 'hbp|' + Math.max(0, p - 1))}<span>${p + 1} / ${pg}</span>${renderPill('›', 'hbp|' + Math.min(pg - 1, p + 1))}</div>` : ''}</div>`
        : '')
    );
  },
};
