import { boundsOf, inkOf, renderInk } from '../ink/strokes.js';
import { PAGE_HEIGHT, extraLines, lineKey, renderEmptyLines } from '../ink/zones.js';
import { shortDate, shortDay, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, notebookData, state } from '../state/store.js';
import { hasNotes, sourceMeeting } from './queries.js';
import { isWeekLate, postponedLabel, repeatLabel, weekOf } from './schedule.js';
import { goTo } from '../ui/components.js';

export const noteIcon = on =>
  `<svg class="nic ${on ? 'on' : ''}" viewBox="0 0 12 14" aria-hidden="true"><path d="M1 1h7l3 3v9H1z"/>${on ? '<path d="M3.5 6h5M3.5 8.3h5M3.5 10.6h3"/>' : ''}</svg>`;
export const meetingLink = (m, o) => {
  if (m.far) return `far|${m.b}|${m.z}`;
  const b = o && inkOf(o).length ? boundsOf(inkOf(o)) : null;
  return b && b[1] + b[3] > 270
    ? goTo('note', m.id + '~' + (Math.floor((b[1] + b[3] / 2) / PAGE_HEIGHT) + 1))
    : goTo('meet', m.id);
};
export const renderTaskRow = (i, o = {}) => {
  const m = sourceMeeting(i),
    late =
      i.k == 't' && !i.done && i.due && i.due <= state.today && i.first < state.today && (!o.half || o.late);
  return `<div class="row ${i.done ? 'done' : ''}"><button data-a="chk|${i.id}" aria-label="${i.k == 't' ? 'Fait' : 'Vu'}"><span class="bx ${i.k} ${i.done ? 'on' : ''}">${i.done && i.k != 'n' ? '✓' : ''}</span></button><button class="ik" data-a="${goTo('item', i.id)}" aria-label="Ouvrir la fiche">${renderInk(i)}</button><span class="mt">${i.pend ? '<span class="re">en attente</span>' : ''}${i.rep && !i.done && !o.half && i.k == 't' ? `<span>${repeatLabel(i.rep).toLowerCase()}</span>` : ''}${late && !o.nolate ? `<span class="re">${postponedLabel(i)}</span>` : isWeekLate(i) && !o.half ? `<span class="re">↻ ${weekLabel(i.first)}</span>` : ''}${o.day && i.due && !late ? `<span>${shortDate(i.due)}</span>` : o.day && i.w ? `<span>${weekLabel(weekOf(i))}</span>` : ''}${o.un && !i.done ? `<button class="tag" data-a="unplan|${i.id}">Déplanifier</button>` : ''}${o.plan && !i.due && !i.done ? `<button class="tag" data-a="plan|${i.id}">Aujourd’hui</button>` : ''}${m && !o.nom && !o.half ? `<button data-a="${meetingLink(m, i)}">‹ réunion ${shortDay(m.d)}</button>` : ''}${i.k == 't' && (hasNotes(i) || !o.half) ? `<button data-a="${goTo('item', i.id)}" aria-label="${hasNotes(i) ? 'Voir la note' : 'Ajouter une note'}">${noteIcon(hasNotes(i))}</button>` : ''}${i.place && !o.nop ? `<button class="tag" data-a="${goTo(i.place[0] == 'P' ? 'proj' : 'bl', i.place)}">${i.place}</button>` : ''}</span></div>`;
};
export const renderMeetingRow = (m, day, half) => {
  const time = m.h || `<span class="hr">${m.allDay ? 'Journée' : 'heure'}</span>`;
  if (half)
    return `<div class="row" style="grid-template-columns:calc(30*var(--u)) minmax(0,1fr) auto"><button data-a="mtime|${m.id}" aria-label="Changer l’heure"><b>${time}</b></button><button class="ik" data-a="${goTo('meet', m.id)}" aria-label="Ouvrir la réunion">${renderInk(m)}</button><span class="mt"><button data-a="${goTo('meet', m.id)}" aria-label="Notes"><b>›</b></button></span></div>`;
  const n = state.items.filter(i => i.src?.z == m.id).length;
  return `<div class="row" style="grid-template-columns:calc(${day ? 52 : 34}*var(--u)) minmax(0,1fr) auto"><button data-a="${day == 2 ? 'dpick|meet|' + m.id : day ? goTo('meet', m.id) : 'mtime|' + m.id}"><b>${day ? shortDay(m.d) : time}</b></button><button class="ik" data-a="${goTo('meet', m.id)}" aria-label="Ouvrir la réunion">${renderInk(m)}</button><span class="mt">${n ? `<span>${n} suite${n > 1 ? 's' : ''}</span>` : ''}${m.place && !day ? `<span class="tag">${m.place}</span>` : ''}<button data-a="${goTo('meet', m.id)}"><b>Notes ›</b></button></span></div>`;
};
export const HIDE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12C5 7.4 8.2 5.4 12 5.4S19 7.4 21.5 12C19 16.6 15.8 18.6 12 18.6S5 16.6 2.5 12ZM4.5 20.5 19.5 3.5"/><circle cx="12" cy="12" r="2.7"/></svg>';
export const doneHeading = (t, n) =>
  state.view[1] != state.today || currentNotebook().arch
    ? t
    : `<button class="hdt" data-a="hdn">${t}</button>` + doneToggle(n);
// Everything shown: a crossed-out eye, to hide done tasks. Hidden: their number in a circle, to see them
// again
export const doneToggle = n =>
  n || state.hdn
    ? `<button class="hdp" data-a="hdn" aria-pressed="${!!state.hdn}" aria-label="${state.hdn ? 'Tâches faites masquées' : 'Masquer les tâches faites'}">${state.hdn ? `<i>${n || 0}</i>` : HIDE_ICON}</button>`
    : '';
export const isDayView = () => state.view[0] == 'day' || state.view[0] == 'list';
// whole: the page of the whole day holds these lines, so « Tout voir » leads there. Otherwise, the list turns its
// own pages
export const renderPaged = (l, n, f, mid = '', whole = isDayView() && l[0]?.k == 't') => {
  const k = session.listCount++;
  session.listContents.push(l.map(i => i.id));
  if (l.length <= n) return l.map(f).join('') + mid;
  const c = Math.max(1, n - 1),
    j = session.justAdded ? l.findIndex(i => i.id == session.justAdded) : -1;
  let p = Math.min(session.listPages[k] || 0, Math.ceil(l.length / c) - 1);
  if (j >= 0) p = session.listPages[k] = Math.floor(j / c);
  const left = l.length - (p + 1) * c;
  return (
    l
      .slice(p * c, p * c + c)
      .map(f)
      .join('') +
    mid +
    `<div class="row mr"><i></i><span>${p ? `<button data-a="cutp|${k}|${p - 1}"><b>‹ Précédentes</b></button>` : ''}${left > 0 || (p && whole) ? (whole ? `<button data-a="dallon"><b>Tout voir, ${l.length - c} de plus ›</b></button>` : `<button data-a="cutp|${k}|${p + 1}"><b>${left} de plus ›</b></button>`) : ''}</span></div>`
  );
};
// A section: its lines, then room to write. If tasks are still hidden, added empty lines give them their
// place.
export const renderSection = (l, n, f, k, due, place, w, base = 1, fill) => {
  const u = Math.min(Math.max(0, extraLines(lineKey(k, due, place))), Math.max(0, l.length - n));
  return renderPaged(
    l,
    n + u,
    f,
    renderEmptyLines(k, due, place, w, base - u, fill),
    isDayView() && k == 't' && due?.[0] != 'W',
  );
};
export const dropHereButton = on =>
  session.moveMode &&
  [...session.movePicks].some(q => {
    const [t, b, id] = q.split('|'),
      i = t == 'i' && notebookData(b).items.find(i => i.id == id);
    return i && i.k == 't' && !i.pri == !!on;
  })
    ? `<button class="p dst put" data-a="pkpri|${on}">Mettre ici</button>`
    : '';
// What a line stands for, from its first button: i|notebook|task or m|notebook|meeting
export const rowIdentity = d => {
  const a = (d || '').split('|');
  return a[0] == 'chk'
    ? ['i', state.book, a[1]]
    : a[0] == 'xchk'
      ? ['i', a[1], a[2]]
      : a[0] == 'mtime'
        ? ['m', state.book, a[1]]
        : a[1] == 'meet' || a[1] == 'note'
          ? ['m', state.book, a[2].split('~')[0]]
          : a[2] == 'meet'
            ? ['m', a[1], a[3]]
            : null;
};
