import { app } from '../../app.js';
import { addDays, mondayOf } from '../../../lib/dates.js';
import { can } from '../../permissions.js';
import {
  backButton,
  count,
  emptyNote,
  emptyText,
  notePage,
  pageTitle,
  section,
  tabs,
  taskRows,
} from '../pieces.js';

const KINDS = { t: 'Tâche', d: 'Décision', n: 'Note' };

// Tabs shared by Tasks and Habits, when habits have no tab of their own at the bottom
export const taskTabs = current => [
  ['Par date', app.goTo('all', ''), current == 'date'],
  ['Souvent reportées', app.goTo('all', 'rep'), current == 'postponed'],
  ...(app.state.hbv && !app.hasHabitTab() ? [['Habitudes', app.goTo('hab', ''), current == 'habits']] : []),
];

const groupByDate = list => {
  const { today } = app.state,
    monday = mondayOf(today),
    nextMonday = addDays(monday, 7);
  return [
    ['Reportées', i => i.due && i.due < today],
    ['Aujourd’hui', i => i.due == today],
    ['Cette semaine', i => (i.w ? app.weekOf(i) == monday : i.due > today && i.due < nextMonday)],
    ['Plus tard', i => (i.w ? app.weekOf(i) > monday : i.due >= nextMonday)],
    ['Sans date', i => !i.due && !i.w],
  ]
    .map(([title, matches]) => section(title, taskRows(list.filter(matches), { showDate: true })))
    .join('');
};

// The task's buttons: when, where, done, priority… What this device may not change is shown as plain text
const taskButtons = task => {
  const { renderPill: pill } = app,
    fact = (text, className = 'p') => `<span class="${className}">${text}</span>`,
    movable = can.move && !task.done && task.pend != 2,
    when = app.whenLabel(app.whenOf(task)),
    meeting = app.sourceMeeting(task),
    buttons = [fact(KINDS[task.k])];
  if (movable) {
    buttons.push(pill(when + ' ▾', 'rmove|' + task.id));
    buttons.push(pill((task.place ? app.placeLabel(task.place, 12) : 'Ranger') + ' ▾', 'rmove|' + task.id));
  } else buttons.push(fact(task.done ? (task.k == 't' ? 'Fait ' : 'Vu ') + app.shortDay(task.done) : when));
  if (can.edit) buttons.push(pill(task.done ? 'Rouvrir' : 'Marquer comme fait', 'chk|' + task.id));
  if (can.prioritize && task.k == 't' && !task.done && task.pend != 2)
    buttons.push(pill(task.pri ? '✓ Priorité' : 'Priorité', 'rpri|' + task.id, task.pri));
  else if (task.pri) buttons.push(fact('Priorité', 'p on'));
  if (task.rep) buttons.push(fact(app.repeatLabel(task.rep)));
  if (task.place && !movable)
    buttons.push(
      pill(app.placeLabel(task.place, 12), app.goTo(task.place[0] == 'P' ? 'proj' : 'bl', task.place)),
    );
  if (meeting && !meeting.far)
    buttons.push(pill('‹ Réunion ' + app.shortDay(meeting.d), app.goTo('meet', meeting.id)));
  const notes = app.sourceNotes(task);
  if (notes) buttons.push(pill('‹ ' + notes.label, notes.action));
  return `<div class="tb wr">${buttons.join('')}</div>`;
};
const taskTitle = task =>
  `<div class="tt ${task.done ? 'done' : ''}"><span class="k ${task.k} ${task.done ? 'on' : ''}" ${can.edit ? `data-a="chk|${task.id}"` : ''} role="checkbox" aria-checked="${!!task.done}" ${can.edit ? '' : 'aria-disabled="true"'} aria-label="${task.k == 't' ? 'Fait' : 'Vu'}">${task.done && task.k != 'n' ? '✓' : ''}</span><h1>${app.renderInk(task, 34)}</h1></div>`;

export const taskPages = {
  all(filter) {
    const { items, names } = app.state,
      open = app.sortTasks(items.filter(i => i.k == 't' && !i.done && !(i.place && names[i.place]?.arch))),
      often = () =>
        open
          .filter(i => app.postponedCount(i) > 1)
          .sort((a, b) => app.postponedCount(b) - app.postponedCount(a));
    return (
      pageTitle('Tâches', count(open.length, 'ouverte')) +
      tabs(taskTabs(filter ? 'postponed' : 'date')) +
      (filter
        ? taskRows(often(), { showPostponed: true }) || emptyText('Aucune tâche reportée plus d’une fois.')
        : groupByDate(open) || emptyText())
    );
  },

  item(id) {
    const task = app.state.items.find(i => i.id == id);
    if (!task) return backButton('Retour') + emptyText();
    return (
      backButton('Retour') +
      taskTitle(task) +
      (app.readTextOf(task)
        ? `<div class="orig">Original<span>${app.renderInk({ e: app.inkOf(task) }, 16)}</span></div>`
        : '') +
      taskButtons(task) +
      `<p class="s bio">${app.taskHistory(task)}</p>` +
      (task.links || [])
        .map(link => `<div class="r"><span class="h">${app.renderInk(link, 21)}</span></div>`)
        .join('') +
      (notePage('i' + id, 260) || emptyNote('i', task.id))
    );
  },
};
