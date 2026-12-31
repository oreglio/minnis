import { composePage } from './compose.js';
import { renderInk } from '../ink/strokes.js';
import { mondayOf } from '../lib/dates.js';
import { notebookName, placeNameIn } from '../notebooks/names.js';
import { activeNotebooks, hasOtherNotebooks, showsNotebooks, showsProjects } from '../notebooks/places.js';
import { shortDay } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { inboxHere } from '../tasks/queries.js';
import { whenLabel } from '../tasks/schedule.js';
import { KIND_NAMES, renderPill } from '../ui/components.js';

export const homePages = {
  home: () => composePage('home').html,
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
