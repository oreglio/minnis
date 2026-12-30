// Habits can be ticked here. Their days, pauses and names are set on the tablet.
import { app } from '../../app.js';
import { addDays, mondayOf } from '../../../lib/dates.js';
import { backButton, capitalize, emptyText, monthName, pageTitle, rowInk, tabs } from '../pieces.js';
import { taskTabs } from './tasks.js';

const firstOfMonth = day => day.slice(0, 8) + '01';
const lastOfMonth = first => addDays(firstOfMonth(addDays(first, 32)), -1);
const monthTitle = day => `${capitalize(monthName(day))} ${day.slice(0, 4)}`;

const habitName = (habit, start, end) => {
  const [done, expected] = app.habitTotals(habit, start, end);
  return `<button class="hnm" data-a="hbe|${habit.id}">${rowInk(habit)}<small>${expected ? done + ' / ' + expected : app.nextHabitLabel(habit)}</small></button>`;
};

export const habitPages = {
  // id, or id~first of the month shown
  habit(argument) {
    const [id, month] = argument.split('~'),
      habit = app.state.hab?.[id];
    if (!habit) return backButton('Habitudes', app.goTo('hab', '')) + emptyText('Supprimée');
    const {
        months: [first],
        before,
        after,
      } = app.habitMonths(habit, month, 1),
      [done, expected] = app.habitTotals(habit, first, lastOfMonth(first)),
      arrow = (target, label, sign) =>
        `<button ${target ? `data-a="hbmo|${id}|${target}"` : 'disabled'} aria-label="${label}">${sign}</button>`;
    return (
      backButton('Retour') +
      `<h1 class="hti">${app.renderInk(habit, 34)}</h1><p class="s">${app.habitSchedule(habit)}</p>` +
      app.habitPauseNote(habit) +
      app.habitStatsRow(habit) +
      `<div class="hbh">${arrow(before, 'Mois précédent', '‹')}<b>${monthTitle(first)}<small>${expected ? done + ' / ' + expected : ''}</small></b>${arrow(after, 'Mois suivant', '›')}</div>` +
      app.habitMonth(habit, first, 1)
    );
  },

  // The grid: 'w' + a Monday, or 'm' + the first of a month
  hab(argument) {
    const { today } = app.state,
      byWeek = argument[0] != 'm',
      start = argument.slice(1) || mondayOf(today),
      end = byWeek ? addDays(start, 6) : lastOfMonth(start),
      reference = start <= today && today <= end ? today : start,
      habits = app.habitsForGrid(start, end),
      shift = n =>
        app.goTo(
          'hab',
          byWeek ? 'w' + addDays(start, 7 * n) : 'm' + firstOfMonth(addDays(start, n > 0 ? 32 : -1)),
        ),
      arrow = (n, label, sign) => `<button data-a="${shift(n)}" aria-label="${label}">${sign}</button>`;
    const weekRow = habit =>
        `<div class="hbw ${app.isPausedBy(habit, end) ? 'hpd' : ''}">${habitName(habit, start, end)}${app.habitWeek(habit, start)}</div>`,
      monthBlock = habit =>
        `<section class="hbo ${app.isPausedBy(habit, end) ? 'hpd' : ''}">${app.isPausedBy(habit, end) ? `<button class="hnm" data-a="hbe|${habit.id}">${rowInk(habit)}<small>En pause</small></button>` : habitName(habit, start, end)}${app.habitMonth(habit, start)}</section>`;
    return (
      pageTitle('Habitudes') +
      (app.hasHabitTab() ? '' : tabs(taskTabs('habits'))) +
      `<div class="hbh">${arrow(-1, byWeek ? 'Semaine précédente' : 'Mois précédent', '‹')}<b>${byWeek ? 'Semaine ' + app.weekLabel(start) : monthTitle(start)}</b>${arrow(1, byWeek ? 'Semaine suivante' : 'Mois suivant', '›')}</div>` +
      tabs([
        ['Semaine', app.goTo('hab', 'w' + (byWeek ? start : mondayOf(reference))), byWeek],
        ['Mois', app.goTo('hab', 'm' + (byWeek ? firstOfMonth(reference) : start)), !byWeek],
      ]) +
      (byWeek && habits.length ? `<div class="hbw hbt">${app.habitWeekHead(start)}</div>` : '') +
      (habits.map(byWeek ? weekRow : monthBlock).join('') ||
        emptyText(byWeek ? 'Aucune habitude cette semaine.' : 'Aucune habitude ce mois-ci.'))
    );
  },
};
