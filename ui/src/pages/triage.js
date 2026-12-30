import { renderInk } from '../ink/strokes.js';
import { shortDay, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { lateTasks, openPlaceTasks, sortTasks } from '../tasks/queries.js';
import { homeList } from '../tasks/schedule.js';
import { goTo, renderHeader, renderPill } from '../ui/components.js';

export const triagePages = {
  tri() {
    const l = [...lateTasks(), ...sortTasks(openPlaceTasks().filter(i => !i.done && i.due == state.today))],
      c = [
        ['ok', 'Fait'],
        ['0', 'Auj.'],
        ['1', 'Demain'],
        ['7', 'Lundi'],
        ['x', 'Sans date'],
      ],
      n = Math.floor(370 / (state.rh + 4)),
      q = l.slice(0, n);
    return (
      renderHeader(
        `${weekLabel(state.today)} / ${shortDay(state.today).toUpperCase()}`,
        'Faire le point',
        'Ne touche que ce qui change. Sans date : attend dans son projet ou sa liste.',
        renderPill('‹ Tableau', goTo('day', state.today)),
      ) +
      (l.length
        ? `<div class="row tri" style="margin-top:calc(12*var(--u))"><b>Tout mettre à</b><div class="ps">${c.map(([v, t]) => renderPill(t, 'triall|' + v)).join('')}</div></div>${q.map(i => `<div class="row tri"><span class="ik">${renderInk(i)}</span><div class="ps">${c.map(([v, t]) => renderPill(v == 'x' && session.triage[i.id] == 'x' ? '→ ' + homeList(i) : t, `tri|${i.id}|${v}`, (session.triage[i.id] || '0') == v)).join('')}</div></div>`).join('')}${l.length > n ? `<div class="empty">Encore ${l.length - n} après validation.</div>` : ''}<div class="ps" style="margin-top:calc(14*var(--u))"><button class="p on" style="flex:1;min-height:calc(30*var(--u));font-size:calc(9.5*var(--u))" data-a="trigo|${q.map(i => i.id)}">Valider</button></div>`
        : '<div class="empty">Tout est à jour.</div>')
    );
  },
};
