import { boundsOf, renderInk, renderStroke, resolveInk } from '../ink/strokes.js';
import { mondayOf } from '../lib/dates.js';
import { notebookName, placeNameIn } from '../notebooks/names.js';
import { activeNotebooks, hasOtherNotebooks, showsNotebooks, showsProjects } from '../notebooks/places.js';
import { PAGE_WIDTH } from '../platform/env.js';
import { longDayAndMonth, shortDay } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { inboxHere, recentNotes, todayEverywhere } from '../tasks/queries.js';
import { doneToggle } from '../tasks/rows.js';
import { postponedLabel, whenLabel } from '../tasks/schedule.js';
import { KIND_NAMES, renderHeader, renderPill } from '../ui/components.js';

export const homePages = {
  home() {
    const d = state.today,
      l0 = todayEverywhere(),
      nf = l0.filter(e => e.i?.done).length,
      l = state.hdn ? l0.filter(e => !e.i?.done) : l0,
      n = Math.floor(270 / state.rh),
      R = recentNotes(),
      N = inboxHere().length,
      cut2 = !session.showAllNow && l.length > n;
    const vis = cut2 ? l.slice(0, n - 1) : l;
    return (
      renderHeader(
        '',
        'Accueil',
        `${session.message || `${longDayAndMonth(d)}`}${session.message && !/^Écris/.test(session.message) ? ' &nbsp;<button data-a="undo"><b>Annuler</b></button>' : ''}`,
      ) +
      `
 <h3>Noter vite <span style="margin-left:auto">${N ? `<button class="more" data-a="go|inbox|"><b>À ranger : ${N} ›</b></button>` : 'à ranger plus tard'}</span></h3><div class="qk"><svg class="zone" data-new="q||" viewBox="0 0 ${PAGE_WIDTH - 58} 30" role="img" aria-label="Écrire une note rapide"><rect width="${PAGE_WIDTH - 58}" height="30" fill="#fff" fill-opacity="0"/></svg><button class="p on" data-a="keepq">Garder</button></div>
 <h3><button class="hdt" data-a="hdn">Maintenant</button>${doneToggle(nf)}</h3>${
   vis
     .map(({ b, x, m, i }) => {
       const o = m || i,
         go = `jump|${b.id}|${m ? 'meet' : 'item'}|${o.id}`,
         late = i && !i.done && i.due < d;
       return `<div class="row hm${vis.some(v => v.m) ? ' hmh' : ''} ${i?.done ? 'done' : ''}">${m ? `<button data-a="${go}"><b>${m.h || '—'}</b></button>` : `<button data-a="xchk|${b.id}|${i.id}" aria-label="Fait"><span class="bx t ${i.done ? 'on' : ''}">${i.done ? '✓' : ''}</span></button>`}<button class="ik" data-a="${go}" aria-label="Ouvrir">${renderInk(m || resolveInk(x, i))}</button><span class="mt">${late ? `<span class="re">${postponedLabel(i)}</span>` : ''}${i?.pri ? '<b>priorité</b>' : ''}</span></div>`;
     })
     .join('') || `<div class="empty">${l0.length ? 'Tout est fait.' : 'Rien pour aujourd’hui.'}</div>`
 }${cut2 ? `<div class="row hm${vis.some(v => v.m) ? ' hmh' : ''}"><i></i><button data-a="allnow"><b>${l.length - n + 1} de plus ›</b></button></div>` : ''}
 ${
   R.length
     ? `<h3>Reprendre <span>tes dernières notes</span></h3><div class="cards c3">${R.map(c => {
         const b = boundsOf(c.e),
           w = Math.max(b[2], 150);
         return `<button class="card" data-a="jump|${c.b.id}|note|${c.k}~${c.pg}"><span><b class="ct1">${c.t}</b>${c.pg > 1 ? `<em>p. ${c.pg}</em>` : ''}</span><svg viewBox="${b[0]} ${b[1]} ${w} ${Math.min(Math.max(b[3], w * 0.4), w * 0.45)}" preserveAspectRatio="xMinYMin meet" aria-hidden="true">${c.e.map(renderStroke).join('')}</svg></button>`;
       }).join('')}</div>`
     : ''
 }`
    );
  },
  inbox() {
    const l = inboxHere(),
      A = activeNotebooks();
    for (const x of session.inboxPicks) if (!l.some(e => e.id == x)) session.inboxPicks.delete(x);
    if (!session.inboxPicks.size && l.length) session.inboxPicks.add(l[0].id);
    if (!A.some(b => b.id == session.inboxChoice.b)) {
      session.inboxChoice.b = (A.find(b => b.id == state.book) || A[0]).id;
      session.inboxChoice.place = null;
    }
    const x = notebookData(session.inboxChoice.b),
      c = Object.keys(x.names)
        .filter(k => (showsProjects() ? /^[PB]/ : /^B/).test(k) && !x.names[k].arch)
        .sort((a, b) => (b[0] == 'P') - (a[0] == 'P') || a.localeCompare(b)),
      n = Math.floor(180 / state.rh),
      ln = (t, h, x = '') => `<div class="ln ${x}"><b>${t}</b>${h}</div>`,
      opts = (k, o) =>
        `<div class="ps">${o.map(([v, t]) => renderPill(t, `iv|${k}|${v}`, (session.inboxChoice[k] || '') == v)).join('')}</div>`;
    return (
      `<div class="eye"><button data-a="go|home|">‹ Accueil</button></div><h2>À ranger</h2><div class="sub">${session.message ? session.message + ' &nbsp;<button data-a="undo"><b>Annuler</b></button>' : l.length ? 'Touche les lignes qui vont au même endroit' : ''}</div>` +
      (l.length
        ? `<h3>Noté vite <span>${l.length > n ? `${l.length - n} de plus ensuite` : ''}</span></h3>${l
            .slice(0, n)
            .map(
              e =>
                `<div class="row all ${session.inboxPicks.has(e.id) ? 'sel' : ''}"><i></i><button class="ik" data-a="ipk|${e.id}" aria-label="Sélectionner" aria-pressed="${session.inboxPicks.has(e.id)}">${renderInk(e)}</button><button class="mt" data-a="ipk|${e.id}" tabindex="-1"><span>${shortDay(e.d)}</span><span class="dot"></span></button></div>`,
            )
            .join('')}
 <section class="grp"><h3>Où les ranger</h3>${ln(
   'Type',
   opts('k', [
     ['t', 'Tâche'],
     ['d', 'Décision'],
     ['n', 'Note'],
   ]),
 )}${
   showsNotebooks()
     ? ln(
         'Carnet',
         opts(
           'b',
           A.map(b => [b.id, notebookName(b, 11)]),
         ),
       )
     : ''
 }${ln(
   'Quand',
   opts('due', [
     ['0', 'Aujourd’hui'],
     ['1', 'Demain'],
     ['W' + mondayOf(state.today), 'Cette semaine'],
     ['x', 'Sans date'],
   ]).replace(
     /<\/div>$/,
     (x => renderPill((x ? whenLabel(session.inboxChoice.due) : 'Autre date') + ' ▾', 'dpick|iv', x))(
       session.inboxChoice.due?.length > 2 && session.inboxChoice.due != 'W' + mondayOf(state.today),
     ) + '</div>',
   ),
 )}${ln('Dans', `<div class="ivp">${opts('place', [['', 'Sans projet'], ...c.map(k => [k, k + ' ' + placeNameIn(x, k)])])}</div>`, 'top')}</section>
 <div class="act"><div><b>${session.inboxPicks.size} ligne${session.inboxPicks.size > 1 ? 's' : ''} choisie${session.inboxPicks.size > 1 ? 's' : ''}</b><p>${[
   KIND_NAMES[session.inboxChoice.k],
   session.inboxChoice.due == 'x'
     ? 'Sans date'
     : session.inboxChoice.due.length > 2
       ? whenLabel(session.inboxChoice.due)
       : session.inboxChoice.due == '1'
         ? 'Demain'
         : 'Aujourd’hui',
   hasOtherNotebooks()
     ? notebookName(
         A.find(b => b.id == session.inboxChoice.b),
         8.5,
       )
     : '',
   session.inboxChoice.place || (session.inboxChoice.due == 'x' ? c.find(k => k[0] == 'B') || '' : ''),
 ]
   .filter(Boolean)
   .map(t => `<span>${t}</span>`)
   .join(
     '<i>›</i>',
   )}</p></div>${renderPill('Supprimer', 'idel')}${renderPill('Ranger', 'file', 1, 'go1')}</div>`
        : '<div class="empty">Tout est rangé.</div>')
    );
  },
};
