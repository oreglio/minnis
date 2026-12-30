import { app } from '../../app.js';
import { can } from '../../permissions.js';
import {
  backButton,
  count,
  emptyText,
  meetingRows,
  notePage,
  pageTitle,
  section,
  taskRows,
} from '../pieces.js';

const inPlace = (place, archived) =>
  app.state.items.filter(i => i.place == place && (archived || app.isShownInLists(i)));
const ROWS = { hidePlace: true, showDate: true };

export const placePages = {
  // All lists (B) or all projects (P). A second letter, as in Ba, shows the archived ones
  hub(which) {
    const { state } = app,
      kind = which[0],
      archived = !!which[1],
      isBacklog = kind == 'B',
      name = isBacklog ? 'Backlog' : 'Projets',
      places = app.allPlaces(kind).filter(code => !!state.names[code].arch == archived),
      archivedCount = app.allPlaces(kind).length - app.activePlaces(kind).length,
      card = code => {
        const open = app.sortTasks(
          state.items.filter(i => i.place == code && i.k == 't' && !i.done),
          'pl|' + code,
        );
        return `<button class="cd" data-a="${app.goTo(isBacklog ? 'bl' : 'proj', code)}"><span><b>${app.placeLabel(code, 15)}</b><small>${state.names[code].pend ? 'en attente' : count(open.length, 'ouverte')}</small></span>${open[0] ? app.renderInk(open[0], 17) : ''}</button>`;
      };
    return (
      pageTitle(archived ? (isBacklog ? 'Listes archivées' : 'Projets archivés') : name) +
      (places.map(card).join('') || emptyText()) +
      (!archived && can.createPlace
        ? `<button class="lk" data-a="radd|${kind}">${isBacklog ? '+ Nouvelle liste' : '+ Nouveau projet'}</button>`
        : '') +
      (archived
        ? `<button class="lk" data-a="hub|${kind}">‹ ${name}</button>`
        : archivedCount
          ? `<button class="lk" data-a="hub|${kind}a">Archives ${archivedCount} ›</button>`
          : '')
    );
  },

  bl(code) {
    const archived = app.state.names[code].arch,
      tasks = app.sortTasks(inPlace(code, archived)),
      isPlanned = i => i.k == 't' && (i.due || i.w) && !archived;
    return (
      backButton('Backlog', archived ? 'hub|Ba' : 'hub|B') +
      pageTitle(app.placeName(code, 30), `BACKLOG ${code}`) +
      (taskRows(
        tasks.filter(i => !isPlanned(i)),
        ROWS,
      ) || emptyText()) +
      section('Déjà planifiées', taskRows(tasks.filter(isPlanned), ROWS)) +
      section('Notes libres', notePage(code))
    );
  },

  proj(code) {
    const archived = app.state.names[code].arch,
      all = inPlace(code, archived),
      tasks = app.sortTasks(all.filter(i => i.k == 't')),
      open = tasks.filter(i => !i.done).length,
      ofKind = kind =>
        taskRows(
          all.filter(i => i.k == kind),
          ROWS,
        ),
      meetings = app.state.meets.filter(m => m.place == code).sort((a, b) => b.d.localeCompare(a.d));
    return (
      backButton('Projets', archived ? 'hub|Pa' : 'hub|P') +
      pageTitle(app.placeName(code, 30), `${count(open, 'tâche')} ouverte${open > 1 ? 's' : ''}`) +
      section('Tâches', taskRows(tasks, ROWS)) +
      section('Décisions', ofKind('d')) +
      section('Notes', ofKind('n')) +
      section('Réunions', meetingRows(meetings, true)) +
      section('Notes libres', notePage(code))
    );
  },
};
