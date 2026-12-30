import {
  habitMonths,
  habitTotals,
  habitsBetween,
  habitsForGrid,
  hasHabitTab,
  isPausedBy,
  isPausedOn,
  nextHabitDay,
  nextHabitLabel,
  nextMonth,
  pausedSince,
} from '../habits/habits.js';
import {
  habitMonth,
  habitNameButton,
  habitPauseNote,
  habitSchedule,
  habitSettings,
  habitStatsRow,
  habitWeek,
  habitWeekHead,
} from '../habits/view.js';
import { monthNames } from '../i18n/language.js';
import { readTextOf, renderInk } from '../ink/strokes.js';
import { renderEmptyLine } from '../ink/zones.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { activeNotebooks } from '../notebooks/places.js';
import { remote } from '../platform/env.js';
import { isBeingRead } from '../reading/convert.js';
import { shortDate, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { goTo, renderHeader, renderPill, viewTabs } from '../ui/components.js';

const monthTitle = d => {
  const m = monthNames[parseDate(d).getMonth()];
  return `${m[0].toUpperCase() + m.slice(1)} ${d.slice(0, 4)}`;
};

export const habitsPages = {
  habit(a) {
    const [id, month] = a.split('~'),
      h = state.hab?.[id];
    if (!h)
      return (
        '<div class="eye"><button data-a="back">‹ Retour</button></div>' +
        renderHeader('HABITUDE', 'Supprimée', '')
      );
    const { months, before, after } = habitMonths(h, month),
      text = readTextOf(h);
    return `<div class="eye"><button data-a="back">‹ Retour</button></div><div class="bigink hbi"><button class="ttl" data-a="rew|${id}" aria-label="Réécrire">${renderInk(h, 38)}</button>${remote ? '' : `<span class="ps end" style="flex-wrap:nowrap">${renderPill(session.wantedReading?.l.has(id) ? 'Lecture…' : 'Aa', 'txm|' + id, !!text)}${renderPill('Réécrire', 'rew|' + id)}</span>`}</div>${
      text
        ? `<div class="orig">Original<span>${renderInk({ e: h.e }, 16)}</span>${remote ? '' : renderPill('Corriger', 'txe|' + id)}</div>`
        : isBeingRead(h)
          ? '<div class="orig">Lecture…</div>'
          : ''
    }${remote ? `<div class="empty">${habitSchedule(h)}</div>` : ''}${habitPauseNote(h)}${habitStatsRow(h)}<h3 class="air">Jour par jour <span class="mo2 hmv">${before ? `<button class="more" data-a="hbmo|${id}|${before}" aria-label="Mois précédent">‹</button>` : ''}${after ? `<button class="more" data-a="hbmo|${id}|${after}" aria-label="Mois suivant">›</button>` : ''}</span></h3><div class="hbs">${months
      .map(m => {
        const [x, t] = habitTotals(h, m, addDays(nextMonth(m), -1));
        return `<section><div class="hmt"><b>${monthTitle(m)}</b><span>${t ? x + ' / ' + t : ''}</span></div>${habitMonth(h, m, !!remote)}</section>`;
      })
      .join(
        '',
      )}</div>${remote ? '' : `<h3 class="air">Réglages</h3>${habitSettings(h)}<div class="ps hfin">${pausedSince(h) ? '' : renderPill('Mettre en pause', 'hpz|' + id)}${activeNotebooks().length > 1 ? renderPill('Autre carnet ▾', 'hbto|' + id) : ''}${renderPill('Supprimer', 'hbdel|' + id)}</div>`}`;
  },
  hab(a) {
    const T = state.today,
      wk0 = a[0] != 'm',
      f = a.slice(1) || mondayOf(T),
      end = wk0 ? addDays(f, 6) : addDays(addDays(f, 32).slice(0, 8) + '01', -1),
      l = habitsForGrid(f, end),
      ed = !remote && !currentNotebook().arch,
      can = !currentNotebook().arch && !session.habitSelection,
      n = wk0 ? 10 : 6,
      // La ligne où écrire (null) reste sous les habitudes actives, au-dessus de celles en pause
      active = l.filter(h => !isPausedBy(h, end)).length,
      rows = wk0 && can ? [...l.slice(0, active), null, ...l.slice(active)] : l,
      pg = Math.max(1, Math.ceil(rows.length / n)),
      p = Math.min(session.habitPage, pg - 1),
      q = rows.slice(p * n, p * n + n),
      td = habitsBetween(T),
      dn = td.filter(h => h.log[T]).length,
      mv = k =>
        goTo('hab', wk0 ? 'w' + addDays(f, 7 * k) : 'm' + addDays(f, k > 0 ? 32 : -1).slice(0, 8) + '01');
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
      `<div class="ps flt" style="margin-top:calc(9*var(--u));align-items:center">${renderPill('Semaine', goTo('hab', 'w' + (wk0 ? f : mondayOf(f <= T && T <= end ? T : f))), wk0)}${renderPill('Mois', goTo('hab', 'm' + (wk0 ? (f <= T && T <= end ? T : f).slice(0, 8) + '01' : f)), !wk0)}<span class="hnv">${renderPill('‹', mv(-1))}<b>${wk0 ? 'Semaine ' + weekLabel(f) : monthTitle(f)}</b>${renderPill('›', mv(1))}</span><span class="seg" role="group" aria-label="Forme">${renderPill('Carrés', 'hbf|', state.hbf != 'c')}${renderPill('Cercles', 'hbf|c', state.hbf == 'c')}</span></div>` +
      (wk0
        ? `<div class="hwk ${session.habitSelection ? 'hsl' : ''}">${l.length ? `<div class="hbh7 hbr"><span></span>${habitWeekHead(f)}<span></span></div>` : ''}${q
            .map(h => {
              if (!h) return renderEmptyLine('h', '', '');
              const [x, t] = habitTotals(h, f, end),
                paused = isPausedBy(h, end);
              return `<div class="hbr ${paused ? 'hpd' : ''} ${session.habitSelection?.has(h.id) ? 'sel' : ''}">${habitNameButton(h)}${renderInk(h, 18)}</button>${t || paused || isPausedOn(h, f) ? habitWeek(h, f) + `<span>${t ? x + ' / ' + t : ''}</span>` : `<span class="hnx">${nextHabitDay(h) ? `Prochaine fois <b>${shortDate(nextHabitDay(h))}</b>` : 'Aucun jour prévu'}</span>`}</div>`;
            })
            .join(
              '',
            )}</div>${!l.length ? '<div class="empty">Écris une habitude sur la ligne, puis choisis ses jours.</div>' : ''}`
        : `<div class="hbs ${session.habitSelection ? 'hsl' : ''}">${
            q
              .map(h => {
                const [x, t] = habitTotals(h, f, end);
                const paused = isPausedBy(h, end);
                return `<section class="${paused ? 'hpd' : ''} ${session.habitSelection?.has(h.id) ? 'sel' : ''}">${habitNameButton(h)}${renderInk(h, 15)}<span>${paused ? 'En pause' : t ? x + ' / ' + t : nextHabitLabel(h)}</span></button>${habitMonth(h, f)}</section>`;
              })
              .join('') || '<div class="empty">Aucune habitude ce mois-ci.</div>'
          }</div>`) +
      (pg > 1 || session.habitSelection
        ? `<div class="bar" style="height:calc(26*var(--u))">${!session.habitSelection ? '' : `<div class="ps hba">${session.habitSelection.size ? `<b class="ct">${session.habitSelection.size}${pg > 1 ? '' : ` sélectionnée${session.habitSelection.size > 1 ? 's' : ''}`}</b>${renderPill('✕', 'hbno')}${activeNotebooks().length > 1 ? renderPill('Copier ▾', 'hbmp|c') + renderPill('Déplacer ▾', 'hbmp|m') : ''}${renderPill('Aa', 'hbtx')}${renderPill('Supprimer', 'hbdm')}` : `<span class="ct">Touche les habitudes à choisir</span>${renderPill('Tout sélectionner', 'hbal|' + l.map(h => h.id))}`}</div>`}${pg > 1 ? `<div class="ps pgn">${renderPill('‹', 'hbp|' + Math.max(0, p - 1))}<span>${p + 1} / ${pg}</span>${renderPill('›', 'hbp|' + Math.min(pg - 1, p + 1))}</div>` : ''}</div>`
        : '')
    );
  },
};
