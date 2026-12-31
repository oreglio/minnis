// Phone version: one column, a menu at the bottom. Same data, same ink and same actions as the tablet page.
import { app } from '../app.js';
import { mondayOf } from '../../lib/dates.js';
import { can } from '../permissions.js';
import { dayPages } from './pages/day.js';
import { habitPages } from './pages/habits.js';
import { notePages } from './pages/notes.js';
import { placePages } from './pages/places.js';
import { settingPages } from './pages/settings.js';
import { taskPages } from './pages/tasks.js';

const pages = { ...dayPages, ...taskPages, ...placePages, ...habitPages, ...notePages, ...settingPages };

let notebooksOpen = false,
  archivedOpen = false,
  currentTab = 0,
  lastScreen = '';

export const isPhone = () => innerWidth < 700;

// The tablet's screens without a phone version lead to the closest one
const phoneView = () => {
  const { state } = app,
    [name, argument] = state.view,
    today = ['day', state.today];
  switch (name) {
    case 'note': {
      const key = argument.split('~')[0];
      if (state.meets.some(m => m.id == key)) return ['meet', key];
      if (key[0] == 'i') return ['item', +key.slice(1)];
      if (key.startsWith('rev')) return ['rev', key.slice(3)];
      return [key[0] == 'P' ? 'proj' : 'bl', key];
    }
    case 'list':
      return ['day', argument];
    case 'books':
      notebooksOpen = true;
      return today;
    case 'wks':
      return ['week', mondayOf(state.today)];
    case 'home':
    case 'inbox':
    case 'tri':
      return today;
  }
  return [name, argument];
};

const HABIT_TAB = 6;
const tabOf = (name, argument) => {
  const habits = app.hasHabitTab() ? HABIT_TAB : 2;
  if (name == 'hub') return argument[0] == 'B' ? 3 : 4;
  return (
    {
      ...{ day: 0, week: 1, rev: 1, cal: 1, all: 2, hab: habits, habit: habits, bl: 3, proj: 4 },
      ...{ notes: 5, meets: 5, find: -1, cfg: -1, pol: -1 },
    }[name] ?? currentTab
  );
};
const renderMenu = () => {
  const { today } = app.state,
    entries = [
      ['Jour', app.goTo('day', today), 0],
      ['Semaine', app.goTo('week', mondayOf(today)), 1],
      ['Tâches', app.goTo('all', ''), 2],
      ['Backlog', 'hub|B', 3],
      ...(app.state.hp ? [] : [['Projets', 'hub|P', 4]]),
      ['Notes', app.goTo('notes', ''), 5],
      ...(app.hasHabitTab() ? [['Habitudes', app.goTo('hab', ''), HABIT_TAB]] : []),
    ];
  return `<nav class="${entries.length > 6 ? 'n7' : ''}">${entries.map(([label, action, tab]) => `<button data-a="${action}" class="${tab == currentTab ? 'on' : ''}">${label}</button>`).join('')}</nav>`;
};

// The + button adds a task to what is on screen: that day, that week, that list
const renderAddButton = (name, argument) => {
  const { today, names } = app.state,
    monday = mondayOf(today);
  if (!can.edit || ['cfg', 'pol', 'find', 'item', 'meet', 'meets', 'hab', 'habit'].includes(name)) return '';
  const inPlace = ['bl', 'proj'].includes(name);
  let when = today;
  if (name == 'day' && argument >= today) when = argument;
  if (name == 'week') when = 'W' + (argument < monday ? monday : argument);
  if (inPlace) when = '';
  return `<button class="fab" data-a="radd|t|${when}|${inPlace && !names[argument].arch ? argument : ''}" aria-label="Ajouter une tâche">+</button>`;
};

const renderHeader = name =>
  `<header>${app.state.hc ? `<button data-a="${app.goTo('cfg', '')}" data-s="0">Réglages</button>` : `<button data-s="1">${app.notebookName(app.currentNotebook(), 13)} ▾</button>`}<span class="maj"></span><button class="lp ${name == 'find' ? 'on' : ''}" data-a="${app.goTo('find', '')}" data-s="0" aria-label="Chercher"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M12.7 12.7 18 18"/></svg></button></header>`;

const notebookCard = book => {
  const { today, book: openId } = app.state,
    isOpen = book.id == openId,
    dueCount = () => {
      const { items, names } = app.notebookData(book.id),
        n = items.filter(
          i => i.k == 't' && !i.done && i.due && i.due <= today && !names[i.place]?.arch,
        ).length;
      return n ? `${n} aujourd’hui` : 'rien aujourd’hui';
    };
  return `<button class="cb ${isOpen ? 'on' : ''}" data-a="open|${book.id}" data-s="0" ${book.pend ? 'disabled' : ''}><span>${app.notebookName(book, 18)}<small>${book.arch ? 'archivé' : dueCount()}</small></span><small>${book.pend ? 'en attente' : isOpen ? 'Ouvert' : 'Ouvrir ›'}</small></button>`;
};
const renderNotebooks = () => {
  const { books } = app.state,
    archived = books.filter(b => b.arch),
    archivedPart = !archived.length
      ? ''
      : archivedOpen
        ? archived.map(notebookCard).join('')
        : '<button class="lk" data-s="2">Carnets archivés ›</button>';
  return `<div class="dim" data-s="0"></div><div class="sh" role="dialog" aria-label="Carnets"><h2>Carnets</h2>${books
    .filter(b => !b.arch)
    .map(notebookCard)
    .join(
      '',
    )}${archivedPart}${can.request ? '<button class="lk" data-a="radd|b" data-s="0">+ Nouveau carnet</button>' : ''}<button class="lk" data-a="${app.goTo('cfg', '')}" data-s="0">Réglages ›</button></div>`;
};

export const renderPhone = (root, translate) => {
  const { state } = app,
    [name, argument] = phoneView(),
    screen = state.book + state.view.join('|'),
    scroll = screen == lastScreen ? scrollY : 0;
  currentTab = tabOf(name, argument);
  root.innerHTML = `<div class="ph" style="--pw:${state.pw || 1.25}">${renderHeader(name)}<div class="b">${(pages[name] || pages.day)(argument)}</div>${renderAddButton(name, argument)}${renderMenu()}${notebooksOpen ? renderNotebooks() : ''}</div>`;
  translate?.();
  if (screen != lastScreen || scroll) scrollTo(0, scroll);
  lastScreen = screen;
};

// data-s: 1 opens the notebooks, 2 shows the archived ones, 0 closes. Runs before the page's own click handler
export const listenToNotebooks = () =>
  document.addEventListener(
    'click',
    e => {
      const button = e.target.closest?.('[data-s]');
      if (!button || !isPhone()) return;
      if (button.dataset.s == '2') archivedOpen = true;
      else {
        notebooksOpen = button.dataset.s == '1';
        if (!notebooksOpen) archivedOpen = false;
      }
      if (app.state.view[0] == 'books' && !notebooksOpen) app.state.view = ['day', app.state.today];
      if (!button.dataset.a) app.render();
    },
    true,
  );
