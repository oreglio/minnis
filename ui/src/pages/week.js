import { dayNames, monthNames } from '../i18n/language.js';
import { fullPageLink, renderZone } from '../ink/zones.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { placeName } from '../notebooks/names.js';
import { weekTitle } from '../notebooks/weeks.js';
import { remote } from '../platform/env.js';
import { shortDay, shortDayAndMonth, weekLabel, weekYear } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { openPlaceTasks, sortTasks, tasksOfDay, tasksOfWeek } from '../tasks/queries.js';
import { renderMeetingRow, renderPaged, renderSection, renderTaskRow } from '../tasks/rows.js';
import { weekOf } from '../tasks/schedule.js';
import { goTo, renderHeader, renderPill, weekTabs } from '../ui/components.js';

export const weekPages = {
  week(m) {
    const e = addDays(m, 6),
      t = tasksOfWeek(m),
      dn = t.filter(i => i.done).length,
      k = sortTasks(state.items.filter(i => i.k == 'd' && i.first >= m && i.first <= e)),
      ms = state.meets.filter(x => x.d >= m && x.d <= e);
    const N = Math.floor(290 / state.rh),
      nk = Math.min(k.length, 3) || 1,
      nm = Math.min(ms.length, 4) || 1,
      nt = Math.max(3, N - nk - nm - 1),
      R = i =>
        renderTaskRow(i, {
          plan: m == mondayOf(state.today),
        });
    return (
      renderHeader(
        `${weekLabel(m)} / ${weekYear(m)} / TÂCHES`,
        weekTitle(m) ? placeName('W' + m, 28) : 'Ma semaine',
        session.message
          ? session.message + ' &nbsp;<button data-a="undo"><b>Annuler</b></button>'
          : `${shortDay(m)} au ${shortDayAndMonth(e)}`,
        weekTabs(m, 'week') +
          (remote || currentNotebook().arch || session.moveMode ? '' : renderPill('Titre', 'name|W' + m)),
      ) +
      `<div class="strip">${[0, 1, 2, 3, 4, 5, 6]
        .map(i => addDays(m, i))
        .map(d => {
          const l = tasksOfDay(d),
            t = l.filter(i => !i.done).length,
            f = l.length - t,
            r = state.meets.filter(m => m.d == d).length;
          return `<button class="p ${d == state.today ? 'on' : ''}" data-a="${goTo('day', d)}">${shortDay(d)}<small>${[d < state.today ? f && f + ' faite' + (f > 1 ? 's' : '') : t && t + ' à faire', r && r + ' réu.'].filter(Boolean).join(', ') || (d < state.today ? 'passé' : 'libre')}</small></button>`;
        })
        .join('')}</div>` +
      `<h3>Dans la semaine <span>${t.length ? `${dn} faite${dn > 1 ? 's' : ''} sur ${t.length}, ` : ''}sans jour précis</span></h3>${state.today > e ? renderPaged(t, nt, R) || '<div class="empty">Rien. Les tâches de chaque jour sont dans le jour.</div>' : renderSection(t, nt, R, 't', 'W' + m, '', undefined, Math.max(1, 3 - t.length), 1)}` +
      `<h3 class="air">Décisions prises</h3>${renderPaged(k, 3, i => renderTaskRow(i)) || '<div class="empty">Aucune cette semaine.</div>'}<h3 class="air">Réunions</h3>${renderPaged(ms, 4, x => renderMeetingRow(x, 1)) || '<div class="empty">Aucune cette semaine.</div>'}`
    );
  },
  rev(m) {
    const e = addDays(m, 6),
      f = openPlaceTasks().filter(i => i.done >= m && i.done <= e),
      r = openPlaceTasks().filter(
        i =>
          i.first &&
          i.first >= m &&
          i.first <= e &&
          (!i.done || i.done > e) &&
          (i.w ? weekOf(i) > m : i.due > e || i.first < state.today),
      ),
      k = state.items.filter(i => i.k == 'd' && i.first >= m && i.first <= e),
      z = (l, x) => renderPaged(l, 5, i => renderTaskRow(i)) || `<div class="empty">${x}</div>`;
    return (
      renderHeader(
        `${weekLabel(m)} / ${weekYear(m)} / BILAN`,
        'Mon bilan',
        `${shortDay(m)} au ${shortDayAndMonth(e)}`,
        weekTabs(m, 'rev'),
      ) +
      `<h3>Terminé <span>${f.length}</span></h3>${z(f, 'Rien de coché pour l’instant.')}<h3>Reporté tout seul <span>${r.length}, rien à recopier</span></h3>${z(r, 'Rien à reporter.')}<h3>Décisions <span>${k.length}</span></h3>${z(k, 'Aucune décision notée.')}<h3>À retenir ${fullPageLink('rev' + m)}</h3>${renderZone('rev' + m, 90)}`
    );
  },
  cal(d) {
    const f = d.slice(0, 8) + '01',
      s = mondayOf(f),
      mo = parseDate(f).getMonth(),
      nx = addDays(f, 32),
      pv = addDays(f, -1);
    let c =
      '<span></span>' +
      [1, 2, 3, 4, 5, 6, 0]
        .map(i => dayNames[i].slice(0, 3).toUpperCase())
        .map(x => `<span>${x}</span>`)
        .join('');
    for (let w = 0; w < 6; w++) {
      const m = addDays(s, w * 7);
      if (w > 3 && parseDate(m).getMonth() != mo) break;
      c += `<button class="p" style="padding:0;align-self:center" data-a="${goTo('week', m)}">${weekLabel(m)}</button>`;
      for (let i = 0; i < 7; i++) {
        const x = addDays(m, i),
          r = state.meets.filter(y => y.d == x).length,
          t = tasksOfDay(x).length,
          k = state.items.filter(y => y.k == 'd' && y.first == x).length;
        c += `<button class="c ${i > 4 ? 'we' : ''} ${parseDate(x).getMonth() != mo ? 'out' : ''} ${x == state.today ? 'now' : ''}" data-a="${goTo('day', x)}">${parseDate(x).getDate()}<small>${[r && r + ' réunion' + (r > 1 ? 's' : ''), t && t + ' tâche' + (t > 1 ? 's' : ''), k && k + ' décis.'].filter(Boolean).join('<br>')}</small></button>`;
      }
    }
    const N = monthNames[mo][0].toUpperCase() + monthNames[mo].slice(1);
    return (
      renderHeader(
        'CALENDRIER',
        N + ' ' + parseDate(f).getFullYear(),
        '',
        renderPill('‹ ' + monthNames[parseDate(pv).getMonth()], goTo('cal', pv)) +
          renderPill(monthNames[parseDate(nx).getMonth()] + ' ›', goTo('cal', nx)),
      ) + `<div class="cal">${c}</div>`
    );
  },
};
