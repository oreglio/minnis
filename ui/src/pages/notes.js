import { showsProjects } from '../notebooks/places.js';
import { hasHabitTab } from '../habits/habits.js';
import { boundsOf, renderInk, renderStroke } from '../ink/strokes.js';
import { MAX_PAGES, PAGE_HEIGHT, inkBottom, pageCount, renderZone } from '../ink/zones.js';
import { escapeHtml } from '../lib/text.js';
import { placeLabel, placeName } from '../notebooks/names.js';
import { shortDay, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { allNotes } from '../tasks/queries.js';
import { goTo, renderHeader, renderPill, viewTabs } from '../ui/components.js';

export const notesPages = {
  notes() {
    const L = allNotes();
    const A = L.filter(x => !session.notesFilter.p || x.p == session.notesFilter.p),
      l = A.filter(x => session.notesFilter.f == 'all' || x.f == session.notesFilter.f).sort((a, b) =>
        b.d.localeCompare(a.d),
      ),
      n = 8,
      pg = Math.max(1, Math.ceil(l.length / n));
    session.notesFilter.n = Math.min(session.notesFilter.n, pg - 1);
    const th = e => {
      const b = boundsOf(e),
        w = Math.max(b[2], 150),
        h = Math.max(b[3], w * 0.36);
      return `<svg viewBox="${b[0]} ${b[1]} ${w} ${Math.min(h, w * 0.38)}" preserveAspectRatio="xMinYMin meet" aria-hidden="true">${e.map(renderStroke).join('')}</svg>`;
    };
    return (
      renderHeader(
        state.hbv && !hasHabitTab() ? '' : 'TOUT AU MÊME ENDROIT',
        'Notes',
        `${l.length} note${l.length > 1 ? 's' : ''}, de la plus récente à la plus ancienne`,
        viewTabs('notes'),
      ) +
      `<div class="ps" style="margin-top:calc(9*var(--u))">${[
        ['all', 'Tout'],
        ['m', 'Réunions'],
        ['t', 'Tâches'],
        ['d', 'Décisions et notes'],
        ...(showsProjects() ? [['p', 'Projets']] : []),
      ]
        .map(([k, t]) => renderPill(t, 'nf|f|' + k, session.notesFilter.f == k))
        .join(
          '',
        )}<button class="p" style="margin-left:auto" data-a="pick|nfil">${session.notesFilter.p ? (placeName(session.notesFilter.p).length > 9 || placeName(session.notesFilter.p)[0] == '<' ? session.notesFilter.p : placeLabel(session.notesFilter.p)) : 'Partout'}&nbsp;&nbsp;▾</button></div>` +
      (l.length
        ? `<div class="cards">${l
            .slice(session.notesFilter.n * n, session.notesFilter.n * n + n)
            .map(
              x =>
                `<button class="card" data-a="${x.a}"><span><b>${x.t}</b>${x.o ? escapeHtml(x.o.t || '') || renderInk(x.o, 11) : ''}<em>${x.d ? shortDay(x.d) : ''} ${x.p || ''}</em></span>${th(x.e)}</button>`,
            )
            .join('')}</div>`
        : '<div class="empty">Aucune note ici.</div>') +
      (pg > 1
        ? `<div class="bar" style="height:calc(26*var(--u))"><div class="ps pgn">${renderPill('‹', 'nf|n|' + Math.max(0, session.notesFilter.n - 1))}<span>${session.notesFilter.n + 1} / ${pg}</span>${renderPill('›', 'nf|n|' + Math.min(pg - 1, session.notesFilter.n + 1))}</div></div>`
        : '')
    );
  },
  note(a) {
    const [k, x] = a.split('~'),
      pg = +x || 1,
      m = state.meets.find(m => m.id == k),
      i = k[0] == 'i' && state.items.find(i => 'i' + i.id == k),
      n = Math.max(pageCount(k), pg),
      blank = inkBottom(k) <= (n - 1) * PAGE_HEIGHT;
    const [t, to] = m
      ? [renderInk(m, 20), goTo('meet', k)]
      : i
        ? [renderInk(i, 20), goTo('item', i.id)]
        : k.startsWith('rev')
          ? ['Bilan ' + weekLabel(k.slice(3)), goTo('rev', k.slice(3))]
          : [placeLabel(k, 16), goTo(k[0] == 'P' ? 'proj' : 'bl', k)];
    return `<div class="eye"><button data-a="back">‹ Retour</button></div><div class="tabs">${[
      ['pen', 'Écrire'],
      ['lasso', 'Entourer'],
      ['rub', 'Gommer'],
    ]
      .map(([q, l]) => renderPill(l, 'tool|' + q, state.tool == q))
      .join(
        '',
      )}</div><button class="nt" data-a="${to}" aria-label="Ouvrir la fiche">${t}</button>${renderZone(k, PAGE_HEIGHT, pg)}<div class="pgr">${Array.from(
      {
        length: n,
      },
      (_, x) =>
        `<button class="p ${x + 1 == pg ? 'on' : ''}" data-a="npage|${k}|${x + 1}" aria-label="Page ${x + 1}">${x + 1}</button>`,
    ).join(
      '',
    )}${n < MAX_PAGES ? `<button class="p dim" data-a="addp|${k}" aria-label="Ajouter une page">+</button>` : ''}${n > 1 && blank ? `<button class="p dim" data-a="delp|${k}" aria-label="Enlever la dernière page, vide">−</button>` : ''}</div>`;
  },
};
