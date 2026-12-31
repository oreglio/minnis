// What the phone screens are made of: rows, titles, tabs. Every function returns HTML.
import { app } from '../app.js';
import { addDays, parseDate } from '../../lib/dates.js';
import { can } from '../permissions.js';
import { canAnnotate } from '../requests.js';

const ROW_SIZE = 21;
export const rowInk = thing => app.renderInk(thing, ROW_SIZE);
export const emptyText = (text = 'Rien ici.') => `<div class="none">${text}</div>`;
export const section = (title, content) => (content ? `<h3>${title}</h3>${content}` : '');
export const pageTitle = (title, subtitle = '') =>
  `<h1>${title}</h1>${subtitle ? `<p class="s">${subtitle}</p>` : ''}`;
export const tabs = list =>
  `<div class="tb">${list.map(([label, action, on]) => app.renderPill(label, action, on)).join('')}</div>`;
export const backButton = (label, action = 'back') =>
  `<button class="up" data-a="${action}">‹ ${label}</button>`;
export const count = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
export const capitalize = word => word[0].toUpperCase() + word.slice(1);
export const byTime = (a, b) => (a.h || 'z').localeCompare(b.h || 'z');

const isLate = task => {
  const { today } = app.state;
  return task.k == 't' && !task.done && task.due && task.due <= today && task.first < today;
};
const taskDetails = (task, { showDate, showPostponed }) => {
  if (showPostponed) return [app.postponedCount(task) + ' fois'];
  const details = [];
  if (task.rep && !task.done) details.push(app.repeatLabel(task.rep).toLowerCase());
  if (isLate(task)) details.push(app.postponedLabel(task));
  else if (app.isWeekLate(task)) details.push('↻ ' + app.weekLabel(task.first));
  else if (showDate && task.due) details.push(app.shortDate(task.due));
  else if (showDate && task.w) details.push(app.weekLabel(app.weekOf(task)));
  return details;
};
export const checkbox = task =>
  `<span class="k ${task.k} ${task.done ? 'on' : ''}" ${can.edit ? `data-a="chk|${task.id}" role="checkbox" aria-checked="${!!task.done}" aria-label="${task.k == 't' ? 'Fait' : 'Vu'}"` : ''}>${task.done && task.k != 'n' ? '✓' : ''}</span>`;

// A task, a decision or a note. Options: showDate, showPostponed, hidePlace
export const taskRow = (task, options = {}) => {
  const details = [task.pend ? 'en attente' : '', ...taskDetails(task, options)]
    .filter(Boolean)
    .map(text => `<span>${text}</span>`)
    .join('');
  return `<button class="r ${task.done ? 'done' : ''}" data-a="${app.goTo('item', task.id)}">${checkbox(task)}<span class="h">${rowInk(task)}</span><small>${details}${app.hasNotes(task) ? app.noteIcon(1) : ''}${task.place && !options.hidePlace ? `<b>${task.place}</b>` : ''}</small></button>`;
};
export const taskRows = (list, options) => list.map(task => taskRow(task, options)).join('');

export const meetingRows = (list, showDay) =>
  list
    .map(
      meeting =>
        `<button class="r" data-a="${app.goTo('meet', meeting.id)}"><span class="at">${showDay ? app.shortDay(meeting.d) : meeting.h || '—'}</span><span class="h">${rowInk(meeting)}</span><small>${meeting.place ? `<b>${meeting.place}</b>` : ''}<span>›</span></small></button>`,
    )
    .join('');

// The seven days of a week. target: the screen the arrows stay on, day or week
export const dayStrip = (monday, target, selected) => {
  const { today, meets } = app.state,
    arrow = (days, label, sign) =>
      `<button data-a="${app.goTo(target, addDays(selected || monday, days))}" aria-label="${label}">${sign}</button>`,
    dayButton = day => {
      const busy = app.tasksOfDay(day).some(i => !i.done) || meets.some(m => m.d == day);
      return `<button class="${day == selected ? 'on' : ''} ${day == today ? 'now' : ''}" data-a="${app.goTo('day', day)}">${app.dayNames[parseDate(day).getDay()]}<b>${parseDate(day).getDate()}</b><i>${busy ? '•' : ''}</i></button>`;
    };
  return `<div class="days">${arrow(-7, 'Semaine précédente', '‹')}${weekDays(monday).map(dayButton).join('')}${arrow(7, 'Semaine suivante', '›')}</div>`;
};
export const weekDays = monday => [0, 1, 2, 3, 4, 5, 6].map(n => addDays(monday, n));
export const dayTitle = day =>
  `${app.longDayNames[parseDate(day).getDay()]} ${app.dayNumber(parseDate(day).getDate())}`;
export const monthName = day => app.monthNames[parseDate(day).getMonth()];

// The handwritten page behind a task, a meeting or a project
export const notePage = (key, minHeight = 200) => {
  const bottom = app.inkBottom(key);
  return bottom
    ? `<div class="ink-page">${app.renderZone(key, Math.max(minHeight, Math.ceil(bottom) + 24))}</div>`
    : '';
};
export const emptyNote = (kind, id) =>
  can.note && canAnnotate(kind, id)
    ? `<button class="wn" data-a="rnote|${kind}|${id}">+ Écrire une note</button>`
    : emptyText('Aucune note ici.');
