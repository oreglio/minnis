import { hasHabitTab } from '../habits/habits.js';
import { readTextOf, renderInk } from '../ink/strokes.js';
import { fullPageLink, renderEmptyLine, renderZone } from '../ink/zones.js';
import { groupMeetings, openTasksOf } from '../meetings/meetings.js';
import { placeLabel, placeName } from '../notebooks/names.js';
import { native, remote } from '../platform/env.js';
import { isBeingRead } from '../reading/convert.js';
import { shortDate, shortDay, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { noteIcon, renderPaged, renderTaskRow } from '../tasks/rows.js';
import { repeatLabel } from '../tasks/schedule.js';
import { goTo, renderHeader, renderPill, viewTabs } from '../ui/components.js';

export const meetingsPages = {
  meets() {
    const { G, up, old } = groupMeetings(session.meetingsFilter.f, session.meetingsFilter.p),
      d = state.today,
      can =
        !currentNotebook().arch &&
        !state.names[session.meetingsFilter.p]?.arch &&
        session.meetingsFilter.f != 'old',
      rows = [],
      td = 'Aujourd’hui';
    if (can) {
      if (!G.has(td)) {
        const r = [...G];
        G.clear();
        G.set(td, []);
        for (const [k, l] of r) G.set(k, l);
      }
    }
    for (const [h, l] of G) {
      rows.push({
        h,
      });
      for (const m of l)
        rows.push({
          m,
        });
      if (can && h == td)
        rows.push({
          w: 1,
        });
    }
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
    session.meetingsFilter.n = Math.min(session.meetingsFilter.n, pg.length - 1);
    const line = m => {
      const o = openTasksOf(m),
        nt = (state.zones[m.id] || []).length;
      return `<div class="row ml"><button data-a="dpick|meet|${m.id}" aria-label="Changer la date"><b>${m.d < d ? shortDay(m.d) : shortDate(m.d)}</b></button><button data-a="mtime|${m.id}" aria-label="Changer l’heure">${m.allDay ? 'Journée' : m.h || '<span class="hr">heure</span>'}</button><button class="ik" data-a="${goTo('meet', m.id)}" aria-label="Ouvrir la réunion">${renderInk(m)}</button><span class="mt">${o ? `<span>${o} à faire</span>` : ''}${nt ? noteIcon(1) : ''}${m.place ? `<button class="tag" data-a="${goTo(m.place[0] == 'P' ? 'proj' : 'bl', m.place)}">${m.place}</button>` : ''}<button data-a="${goTo('meet', m.id)}" aria-label="Notes"><b>›</b></button></span></div>`;
    };
    return (
      renderHeader(
        state.hbv && !hasHabitTab() ? '' : 'TOUT AU MÊME ENDROIT',
        'Réunions',
        `${up} à venir, ${old} passée${old > 1 ? 's' : ''}`,
        viewTabs('meets'),
      ) +
      `<div class="ps flt" style="margin-top:calc(9*var(--u))">${[
        ['all', 'Toutes'],
        ['next', 'À venir'],
        ['old', 'Passées'],
      ]
        .map(([k, t]) => renderPill(t, 'mf|f|' + k, session.meetingsFilter.f == k))
        .join(
          '',
        )}<button class="p" style="margin-left:auto" data-a="pick|mfil">${session.meetingsFilter.p ? (placeName(session.meetingsFilter.p).length > 9 || placeName(session.meetingsFilter.p)[0] == '<' ? session.meetingsFilter.p : placeLabel(session.meetingsFilter.p)) : 'Partout'}&nbsp;&nbsp;▾</button></div><div style="height:calc(6*var(--u))"></div>` +
      `<div style="--rh:${state.rh + 3}">${pg[session.meetingsFilter.n].map(x => (x.h ? `<div class="gh"><span>${x.h}</span></div>` : x.w ? renderEmptyLine('m', d, session.meetingsFilter.p || '') : line(x.m))).join('') || '<div class="empty">Aucune réunion.</div>'}</div>` +
      (pg.length > 1
        ? `<div class="bar" style="height:calc(26*var(--u))"><div class="ps pgn">${renderPill('‹', 'mf|n|' + Math.max(0, session.meetingsFilter.n - 1))}<span>${session.meetingsFilter.n + 1} / ${pg.length}</span>${renderPill('›', 'mf|n|' + Math.min(pg.length - 1, session.meetingsFilter.n + 1))}</div></div>`
        : '')
    );
  },
  meet(id) {
    const m = state.meets.find(x => x.id == id),
      l = state.items.filter(i => i.src?.z == id),
      n = Math.min(l.length, 4),
      by = k => k && state.meets.find(x => x.id == k),
      pv = by(m.pv),
      nx = by(m.nx),
      rp =
        (!remote && !currentNotebook().arch ? renderPill('Supprimer', 'removeMeeting|' + id) : '') +
        (m.ev || (currentNotebook().arch && !m.rep)
          ? ''
          : renderPill(m.rep ? repeatLabel(m.rep) + ' ▾' : 'Répéter ▾', 'rep|' + id, m.rep)) +
        (native && !m.ev && !currentNotebook().arch
          ? renderPill('Ouvrir l’éditeur d’agenda', 'calendarEditor|' + id)
          : '') +
        (pv ? renderPill('‹ La fois d’avant, ' + shortDate(pv.d), goTo('meet', pv.id)) : '') +
        (nx ? renderPill('Suivante, ' + shortDate(nx.d) + ' ›', goTo('meet', nx.id)) : '') +
        (remote || currentNotebook().arch || !m.e?.some(e => !e.t)
          ? ''
          : (readTextOf(m) ? renderPill('Corriger', 'txe|' + id, 0, 'end') : '') +
            renderPill(
              session.wantedReading?.l.has('t' + id) || isBeingRead(m) ? 'Lecture…' : 'Aa',
              'txm|' + id,
              !!readTextOf(m),
              readTextOf(m) ? '' : 'end',
            )),
      H = Math.max(200, 404 - (rp ? 28 : 0) - (n || 1) * state.rh);
    const tb = [
      ['pen', 'Écrire'],
      ['lasso', 'Entourer'],
      ['rub', 'Gommer'],
    ]
      .map(([k, t]) => renderPill(t, 'tool|' + k, state.tool == k))
      .join('');
    return `<div class="eye"><button data-a="${goTo('day', m.d)}">‹ ${weekLabel(m.d)} / ${shortDay(m.d).toUpperCase()} ${m.h ? '/ ' + m.h : ''}</button></div><div class="bigink" style="height:calc(36*var(--u))">${renderInk(m, 30)}<span style="margin-left:auto;display:flex;gap:calc(5*var(--u));flex:none">${renderPill((m.allDay ? 'Toute la journée' : m.h || 'Heure') + ' ▾', 'mtime|' + id)}${renderPill(shortDate(m.d) + ' ▾', 'dpick|meet|' + id)}${m.place ? `<button class="p" data-a="${goTo('proj', m.place)}">${placeLabel(m.place)}</button>` : renderPill('Choisir un projet', 'pick|meet|' + id)}</span></div>${rp ? `<div class="ps" style="margin-top:calc(6*var(--u))">${rp}</div>` : ''}<div class="tabs">${tb}</div><h3>Notes <span>${state.tool == 'lasso' ? 'Entoure ce qui doit ressortir' : 'Un repère en marge : la ligne est déjà rangée'}</span>${fullPageLink(id)}</h3>${renderZone(id, H)}<h3>Sorti de cette réunion</h3>${
      renderPaged(l, 4, i =>
        renderTaskRow(i, {
          day: 1,
          nom: 1,
        }),
      ) || '<div class="empty">Rien encore. Choisis Entourer, puis entoure une ligne.</div>'
    }`;
  },
};
