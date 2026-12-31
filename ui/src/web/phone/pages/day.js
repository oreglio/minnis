import { app } from '../../app.js';
import { addDays, mondayOf, parseDate } from '../../../lib/dates.js';
import {
  byTime,
  capitalize,
  dayStrip,
  dayTitle,
  emptyText,
  meetingRows,
  monthName,
  notePage,
  pageTitle,
  rowInk,
  section,
  tabs,
  taskRows,
  weekDays,
} from '../pieces.js';

const habitRow = (habit, day) => {
  const done = habit.log[day],
    round = app.state.hbf == 'c';
  return `<button class="r ${done ? 'done' : ''}" data-a="hck|${habit.id}|${day}" role="checkbox" aria-checked="${!!done}"><span class="k ${round ? 'n' : 't'} ${done ? 'on' : ''}">${done && !round ? '✓' : ''}</span><span class="h">${rowInk(habit)}</span><small></small></button>`;
};
const habitSection = day => {
  const { today, hbv, hdn } = app.state;
  if (day > today || !hbv) return '';
  const all = app.habitsBetween(day);
  if (!all.length) return '';
  const isToday = day == today,
    doneCount = isToday ? all.filter(h => h.log[day]).length : 0,
    shown = isToday && hdn ? all.filter(h => !h.log[day]) : all;
  return `<h3>Habitudes${doneCount ? app.doneToggle(doneCount) : ''}</h3>${shown.map(h => habitRow(h, day)).join('')}`;
};

export const dayPages = {
  day(day) {
    const { today, hdn, meets } = app.state,
      isToday = day == today,
      all = app.tasksOfDay(day),
      doneCount = isToday ? all.filter(i => i.done).length : 0,
      tasks = isToday && hdn ? all.filter(i => !i.done) : all,
      priorities = tasks.filter(i => i.pri).slice(0, 3),
      others = tasks.filter(i => !priorities.includes(i)),
      kept = app.notesOfDay(day),
      monday = mondayOf(day),
      leftThisWeek = day >= today ? app.tasksOfWeek(monday).filter(i => !i.done).length : 0;
    const taskSection =
      isToday && (others.length || doneCount)
        ? `<h3><button class="hdt" data-a="hdn">À faire</button>${app.doneToggle(doneCount)}</h3>${taskRows(others) || (tasks.length ? '' : emptyText('Tout est fait.'))}`
        : section(day < today ? 'Fait' : 'À faire', taskRows(others));
    const content =
      (priorities.length ? `<div class="pri"><h3>Mes priorités</h3>${taskRows(priorities)}</div>` : '') +
      habitSection(day) +
      section('Réunions', meetingRows(meets.filter(m => m.d == day).sort(byTime))) +
      taskSection +
      section('Décisions', taskRows(kept.filter(i => i.k == 'd'))) +
      section('Notes', taskRows(kept.filter(i => i.k == 'n')));
    return (
      pageTitle(dayTitle(day), `${monthName(day)} ${parseDate(day).getFullYear()}`) +
      dayStrip(monday, 'day', day) +
      (content || emptyText(day < today ? 'Rien de coché ce jour.' : 'Rien ce jour.')) +
      (leftThisWeek
        ? `<button class="lk" data-a="${app.goTo('week', monday)}">Semaine : ${leftThisWeek} ›</button>`
        : '')
    );
  },

  week(monday) {
    const { state } = app,
      { today, hdn } = state,
      sunday = addDays(monday, 6),
      days = weekDays(monday),
      // Current or coming week: done tasks hide as they do on Day. A past week is a memory, shown whole
      canHide = monday >= mondayOf(today),
      tasksOf = day => app.tasksOfDay(day).filter(i => day >= today || i.done),
      all = [...app.tasksOfWeek(monday), ...days.flatMap(tasksOf)],
      doneCount = canHide ? new Set(all.filter(i => i.done).map(i => i.id)).size : 0,
      visible = list => (canHide && hdn ? list.filter(i => !i.done) : list),
      decisions = app.sortTasks(
        state.items.filter(i => i.k == 'd' && i.first >= monday && i.first <= sunday),
      ),
      meetings = state.meets
        .filter(m => m.d >= monday && m.d <= sunday)
        .sort((a, b) => a.d.localeCompare(b.d) || byTime(a, b));
    const content =
      (doneCount && hdn && !visible(all).length ? emptyText('Tout est fait.') : '') +
      section('Dans la semaine', taskRows(visible(app.tasksOfWeek(monday)))) +
      section('Réunions', meetingRows(meetings, true)) +
      days.map(day => section(dayTitle(day), taskRows(visible(tasksOf(day))))).join('') +
      section('Décisions prises', taskRows(decisions));
    return (
      pageTitle(
        state.names['W' + monday] ? app.placeName('W' + monday, 30) : 'Ma semaine',
        weekRange(monday) + (canHide && all.length ? app.doneToggle(doneCount) : ''),
      ) +
      weekTabs(monday, 'week') +
      dayStrip(monday, 'week') +
      (content || emptyText())
    );
  },

  rev(monday) {
    const sunday = addDays(monday, 6),
      { items } = app.state,
      done = items.filter(i => i.k == 't' && i.done >= monday && i.done <= sunday),
      decisions = items.filter(i => i.k == 'd' && i.first >= monday && i.first <= sunday);
    return (
      pageTitle('Mon bilan', weekRange(monday)) +
      weekTabs(monday, 'rev') +
      section('Terminé', taskRows(done) || emptyText('Rien de coché pour l’instant.')) +
      section('Décisions', taskRows(decisions)) +
      section('À retenir', notePage('rev' + monday))
    );
  },

  cal(day) {
    const { today, meets } = app.state,
      first = day.slice(0, 8) + '01',
      month = parseDate(first).getMonth(),
      start = mondayOf(first),
      dayButton = d =>
        parseDate(d).getMonth() != month
          ? '<i></i>'
          : `<button class="${d == today ? 'on' : ''}" data-a="${app.goTo('day', d)}">${parseDate(d).getDate()}<i>${meets.some(m => m.d == d) || app.tasksOfDay(d).length ? '•' : ''}</i></button>`;
    return (
      pageTitle(capitalize(app.monthNames[month]) + ' ' + parseDate(first).getFullYear()) +
      tabs([
        ['‹', app.goTo('cal', addDays(first, -1))],
        ['Aujourd’hui', app.goTo('day', today)],
        ['›', app.goTo('cal', addDays(first, 32))],
      ]) +
      `<div class="mo">${[1, 2, 3, 4, 5, 6, 0].map(n => `<span>${app.dayNames[n][0].toUpperCase()}</span>`).join('')}${Array.from({ length: 42 }, (_, n) => dayButton(addDays(start, n))).join('')}</div>`
    );
  },
};

const weekRange = monday => {
  const sunday = addDays(monday, 6);
  return `${app.shortDay(monday)} au ${app.shortDay(sunday)} ${monthName(sunday)}`;
};
const weekTabs = (monday, current) =>
  tabs([
    ['Semaine', app.goTo('week', monday), current == 'week'],
    ['Bilan', app.goTo('rev', monday), current == 'rev'],
    ['Calendrier', app.goTo('cal', monday)],
  ]);
