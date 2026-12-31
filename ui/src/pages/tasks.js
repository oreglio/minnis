import { hasHabitTab } from '../habits/habits.js';
import { inkOf, readTextOf, renderInk } from '../ink/strokes.js';
import { fullPageLink, renderEmptyLine, renderZone } from '../ink/zones.js';
import { addDays, mondayOf } from '../lib/dates.js';
import { placeButton, placeLabel } from '../notebooks/names.js';
import { activePlaces, hasOtherNotebooks, showsProjects } from '../notebooks/places.js';
import { remote } from '../platform/env.js';
import { isBeingRead } from '../reading/convert.js';
import { shortDate, shortDay, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import {
  hasNotes,
  isVisible,
  openPlaceTasks,
  sortTasks,
  sourceMeeting,
  sourceNotes,
} from '../tasks/queries.js';
import { doneToggle, meetingLink, noteIcon } from '../tasks/rows.js';
import {
  isWeekLate,
  postponedCount,
  postponedLabel,
  repeatLabel,
  taskHistory,
  weekOf,
  whenLabel,
  whenOf,
} from '../tasks/schedule.js';
import { KIND_NAMES, goTo, renderHeader, renderPill, viewTabs } from '../ui/components.js';

export const tasksPages = {
  all() {
    const d = state.today,
      tm = addDays(mondayOf(d), 7),
      all = openPlaceTasks().filter(i => !session.tasksFilter.p || i.place == session.tasksFilter.p),
      F = {
        open: i => !i.done || i.done == d,
        late: i => postponedCount(i) > 0 && (!i.done || i.done == d),
        none: i => !i.due && !i.w && (!i.done || i.done == d),
        done: i => i.done,
      };
    const l0 = all.filter(F[session.tasksFilter.f]),
      hd = !currentNotebook().arch && session.tasksFilter.f != 'done',
      l = sortTasks(hd ? l0.filter(isVisible) : l0);
    if (session.tasksFilter.f == 'done') l.sort((a, b) => b.done.localeCompare(a.done));
    if (session.tasksFilter.f == 'late') l.sort((a, b) => postponedCount(b) - postponedCount(a));
    const g = i =>
      session.tasksFilter.g == 'place'
        ? i.place || 'Sans projet ni liste'
        : session.tasksFilter.f == 'done'
          ? 'Faites ' + shortDay(i.done)
          : session.tasksFilter.f == 'late'
            ? postponedCount(i) > 4
              ? '5 fois et plus'
              : postponedCount(i) > 2
                ? '3 ou 4 fois'
                : '1 ou 2 fois'
            : i.w
              ? weekOf(i) == mondayOf(d)
                ? 'Cette semaine'
                : 'Plus tard'
              : !i.due
                ? 'Sans date'
                : i.due < d
                  ? 'Reportées'
                  : i.due == d
                    ? 'Aujourd’hui'
                    : i.due < tm
                      ? 'Cette semaine'
                      : 'Plus tard';
    if (session.tasksFilter.g == 'place') l.sort((a, b) => (a.place || 'Z').localeCompare(b.place || 'Z'));
    const G = new Map(),
      can =
        !currentNotebook().arch &&
        !state.names[session.tasksFilter.p]?.arch &&
        (session.tasksFilter.f == 'open' || session.tasksFilter.f == 'none'),
      b1 = activePlaces('B')[0],
      tw = 'W' + mondayOf(d);
    if (session.tasksFilter.f == 'open' && session.tasksFilter.g == 'date')
      for (const h of ['Reportées', 'Aujourd’hui', 'Cette semaine', 'Plus tard', 'Sans date']) G.set(h, []);
    for (const i of l) {
      const h = g(i);
      G.has(h) ? G.get(h).push(i) : G.set(h, [i]);
    }
    if (can && session.tasksFilter.f == 'none' && session.tasksFilter.g == 'date' && !G.size)
      G.set('Sans date', []);
    if (can && session.tasksFilter.g == 'place' && !G.size)
      G.set(session.tasksFilter.p || (session.tasksFilter.f == 'none' ? b1 : 'Sans projet ni liste'), []);
    // Where a task written in a section goes: [due date, place], or nothing if the section is not filled by
    // hand
    const to = h =>
      !can || h == 'Reportées'
        ? null
        : session.tasksFilter.g == 'place'
          ? h == 'Sans projet ni liste'
            ? session.tasksFilter.f == 'none'
              ? null
              : [d, '']
            : ['', h]
          : h == 'Sans date'
            ? ['', session.tasksFilter.p || b1]
            : [h == 'Aujourd’hui' ? d : h == 'Cette semaine' ? tw : 'W' + tm, session.tasksFilter.p || ''];
    for (const [h, x] of G)
      if (
        !x.length &&
        !(can && ['Aujourd’hui', 'Sans date', session.tasksFilter.p, b1, 'Sans projet ni liste'].includes(h))
      )
        G.delete(h);
    const ks = [...G.keys()].filter(to),
      at = ks.includes(session.tasksFilter.a)
        ? session.tasksFilter.a
        : ks.includes('Aujourd’hui')
          ? 'Aujourd’hui'
          : ks[0],
      rows = [];
    for (const [h, x] of G) {
      rows.push({
        h,
        to: to(h),
      });
      if (h == at)
        rows.push({
          w: to(h),
        });
      for (const i of x)
        rows.push({
          i,
        });
    }
    // Pages rather than scrolling: sharper on e-ink. A title never ends up alone at the bottom.
    const n = Math.floor(352 / (state.rh + 3)),
      pg = [];
    let c = [];
    for (const x of rows) {
      if (c.length == n || (x.h && c.length == n - 1)) {
        pg.push(c);
        c = [];
      }
      c.push(x);
    }
    if (c.length || !pg.length) pg.push(c);
    const wp = pg.findIndex(c => c.some(x => x.w));
    if (session.tasksFilter.go && wp >= 0) session.tasksFilter.n = wp;
    session.tasksFilter.go = 0;
    session.tasksFilter.n = Math.min(session.tasksFilter.n, pg.length - 1);
    const q = session.pickedTasks.size,
      cnt = k => all.filter(F[k]).filter(i => k == 'done' || !i.done).length;
    return (
      renderHeader(
        state.hbv && !hasHabitTab() ? '' : 'TOUT AU MÊME ENDROIT',
        hd ? '<button class="hdt" data-a="hdn">Tâches</button>' : 'Tâches',
        (session.message
          ? `<span>${session.message} &nbsp;<button data-a="undo"><b>Annuler</b></button></span>`
          : '<span>Touche un rond pour sélectionner</span>') +
          (hd ? doneToggle(l0.filter(i => i.done).length) : ''),
        viewTabs('all'),
      ) +
      `<div class="ps flt" style="margin-top:calc(9*var(--u))">${[
        ['open', 'Ouvertes'],
        ['late', 'Reportées'],
        ['none', 'Sans date'],
        ['done', 'Faites'],
      ]
        .map(([k, t]) => renderPill(`${t} ${cnt(k)}`, 'tf|f|' + k, session.tasksFilter.f == k))
        .join(
          '',
        )}<span class="seg" role="group" aria-label="Regrouper">${renderPill('Date', 'tf|g|date', session.tasksFilter.g == 'date')}${renderPill(showsProjects() ? 'Projet' : 'Liste', 'tf|g|place', session.tasksFilter.g == 'place')}</span><button class="p" data-a="pick|filt">${session.tasksFilter.p || 'Partout'}&nbsp;&nbsp;▾</button></div><div style="height:calc(6*var(--u))"></div>` +
      `<div style="--rh:${state.rh + 3}">` +
      (pg[session.tasksFilter.n]
        .map(x =>
          x.h
            ? `<div class="gh"><span>${state.names[x.h] ? placeLabel(x.h, 10) : x.h}</span>${!x.to ? '' : x.h == at ? (x.to[0] > d ? `<small>${x.to[0] == tw ? 'sans jour précis' : 'ce sera pour ' + weekLabel(x.to[0].slice(1))}</small>` : '') : `<button data-a="addt|${x.h}">+ Ajouter</button>`}</div>`
            : x.w
              ? renderEmptyLine('t', ...x.w)
              : `<div data-pick="${x.i.id}" class="row all ${x.i.done ? 'done' : ''} ${session.pickedTasks.has(x.i.id) ? 'sel' : ''}"><button data-a="chk|${x.i.id}" aria-label="Fait"><span class="bx t ${x.i.done ? 'on' : ''}">${x.i.done ? '✓' : ''}</span></button><button class="ik" data-a="${goTo('item', x.i.id)}" aria-label="Ouvrir la fiche">${renderInk(x.i)}</button><span class="mt">${hasNotes(x.i) ? `<button data-a="${goTo('item', x.i.id)}" aria-label="Voir la note">${noteIcon(1)}</button>` : ''}${x.i.pri && !x.i.done ? '<b>priorité</b>' : ''}${x.i.due && !x.i.done ? `<span>${x.i.first < d && x.i.due <= d ? postponedLabel(x.i) : shortDate(x.i.due) + (session.tasksFilter.f == 'late' && postponedCount(x.i) > 2 ? `, ${postponedCount(x.i)} fois` : '')}</span>` : x.i.w && !x.i.done ? `<span>${isWeekLate(x.i) ? '↻ ' + weekLabel(x.i.first) : weekLabel(weekOf(x.i))}</span>` : ''}${x.i.place ? `<button class="tag" data-a="${goTo(x.i.place[0] == 'P' ? 'proj' : 'bl', x.i.place)}">${x.i.place}</button>` : ''}<button class="sl" data-a="tog|${x.i.id}" aria-label="Sélectionner" aria-pressed="${session.pickedTasks.has(x.i.id)}"><span class="dot"></span></button></span></div>`,
        )
        .join('') || '<div class="empty">Rien ici.</div>') +
      '</div>' +
      `<div class="bar">${q ? `<div class="ps"><b class="ct">${q} sélectionnée${q > 1 ? 's' : ''}</b>${renderPill('✕', 'tognone')}${renderPill('Supprimer', 'del1')}${hasOtherNotebooks() ? renderPill('Carnet ▾', 'mv') : ''}${renderPill('Aa', 'txb')}</div><div class="ps">${renderPill('Aujourd’hui', 'bulk|0', 1)}${renderPill('Priorité', 'bulk|pri')}${renderPill('Demain', 'bulk|1')}${renderPill('Date ▾', 'dpick|bulk')}${renderPill('Sans date', 'bulk|x')}${renderPill('Ranger ▾', 'pick|bulk')}${renderPill('Fait', 'bulk|ok')}</div>` : `<div class="ps"><span class="ct">${l.length} tâche${l.length > 1 ? 's' : ''}</span>${l.length ? renderPill('Tout sélectionner', 'togall|' + l.filter(i => !i.done || session.tasksFilter.f == 'done').map(i => i.id)) : ''}${wp != session.tasksFilter.n && !currentNotebook().arch && !state.names[session.tasksFilter.p]?.arch ? renderPill('+ Nouvelle tâche', 'addt|') : ''}</div>`}${pg.length > 1 ? `<div class="ps pgn">${renderPill('‹', 'tf|n|' + Math.max(0, session.tasksFilter.n - 1))}<span>${session.tasksFilter.n + 1} / ${pg.length}</span>${renderPill('›', 'tf|n|' + Math.min(pg.length - 1, session.tasksFilter.n + 1))}</div>` : ''}</div>`
    );
  },
  item(id) {
    const i = state.items.find(x => x.id == id);
    if (!i) return renderHeader('FICHE', 'Supprimée', '');
    const m = sourceMeeting(i),
      notes = sourceNotes(i),
      n = state.today;
    return `<div class="eye"><button data-a="back">‹ Retour</button></div><div class="tabs">${renderPill(KIND_NAMES[i.k] + ' ▾', 'kind|' + id)}</div><div class="bigink ${i.done ? 'fait' : ''}"><button class="chk" data-a="chk|${id}" role="checkbox" aria-checked="${!!i.done}" aria-label="${i.k == 't' ? 'Fait' : 'Vu'}"><span class="bx ${i.k} ${i.done ? 'on' : ''}">${i.done && i.k != 'n' ? '✓' : ''}</span></button><button class="ttl" data-a="rew|${id}" aria-label="Réécrire">${renderInk(i, 38)}</button><span class="ps end" style="flex-wrap:nowrap">${remote ? '' : `<button class="p ${readTextOf(i) ? 'on' : ''}" data-a="txm|${id}" aria-pressed="${!!readTextOf(i)}" aria-label="Afficher en texte">${session.wantedReading?.l.has('x' + id) ? 'Lecture…' : 'Aa'}</button>`}${renderPill('Réécrire', 'rew|' + id)}</span></div>${
      readTextOf(i)
        ? `<div class="orig">Original<span>${renderInk(
            {
              e: inkOf(i),
            },
            16,
          )}</span>${remote ? '' : renderPill('Corriger', 'txe|' + id)}</div>`
        : isBeingRead(i)
          ? '<div class="orig">Lecture…</div>'
          : ''
    }<div class="one">${renderPill((i.due ? ((i.due < n && !i.done && i.k == 't') || i.due == n ? 'Aujourd’hui' : shortDate(i.due)) : whenLabel(whenOf(i))) + ' ▾', 'when|' + id)}${placeButton(i.place, 'item|' + id)}${i.k == 't' ? renderPill(i.pri ? '✓ Priorité' : 'Priorité', `set|${id}|pri|${i.pri ? '' : 1}`, i.pri) + (i.done ? '' : renderPill((i.rep ? repeatLabel(i.rep) : 'Répéter') + ' ▾', 'rep|' + id)) : ''}${m ? `<button class="p" data-a="${meetingLink(m, i)}">‹ Réunion ${shortDay(m.d)}</button>` : ''}${notes ? renderPill('‹ ' + notes.label, notes.action) : ''}</div>${
      (i.links || []).length
        ? `<h3>Extraits rattachés</h3>${i.links
            .slice(-3)
            .map(l => {
              const x = sourceMeeting(l),
                y = sourceNotes(l);
              return `<div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span class="ik">${renderInk(l)}</span><span class="mt">${x ? `<button data-a="${meetingLink(x, l)}">‹ réunion ${shortDay(x.d)}</button>` : y ? `<button data-a="${y.action}">‹ ${y.label}</button>` : l.src || l.from ? 'réunion supprimée' : 'notes supprimées'}</span></div>`;
            })
            .join('')}`
        : ''
    }<h3>Notes <span>${taskHistory(i)}</span>${fullPageLink('i' + id)}</h3>${renderZone('i' + id, 370 - (readTextOf(i) || isBeingRead(i) ? 27 : 0) - ((i.links || []).length ? 27 + Math.min(3, i.links.length) * state.rh : 0))}<div class="ps" style="margin-top:calc(10*var(--u))">${renderPill(i.done ? 'Rouvrir' : i.k == 't' ? 'Marquer comme fait' : 'Marquer comme vu', 'chk|' + id)}${renderPill('Supprimer', 'del|' + id)}</div>`;
  },
};
