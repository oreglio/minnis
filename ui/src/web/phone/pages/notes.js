import { app } from '../../app.js';
import { escapeHtml } from '../../../lib/text.js';
import {
  backButton,
  count,
  emptyNote,
  emptyText,
  notePage,
  pageTitle,
  rowInk,
  section,
  tabs,
  taskRows,
} from '../pieces.js';

// Notes and meetings share their tabs. From Meetings, a tab first has to come back to Notes: nts instead of nf
const noteTabs = (current, fromMeetings) =>
  tabs(
    [
      ['all', 'Tout'],
      ['m', 'Réunions'],
      ['t', 'Tâches'],
      ['d', 'Décisions et notes'],
      ['p', 'Projets'],
    ].map(([key, label]) => [
      label,
      key == 'm' ? app.goTo('meets', '') : fromMeetings ? 'nts|' + key : 'nf|f|' + key,
      current == key,
    ]),
  );

const noteCard = note => {
  const [left, top, width, height] = app.boundsOf(note.e),
    shownWidth = Math.max(width, 240),
    shownHeight = Math.min(Math.max(height, 20), shownWidth * 0.42),
    owner = note.o && note.f != 'd' ? escapeHtml(note.o.t || '') || app.renderInk(note.o, 15) : '';
  return `<button class="cd" data-a="${note.a}"><span><b>${note.t}</b><small>${note.d ? app.shortDate(note.d) : ''} ${note.p || ''}</small></span>${owner}<svg class="th" viewBox="${left} ${top} ${shownWidth} ${shownHeight}" preserveAspectRatio="xMinYMin meet" aria-hidden="true">${note.e.map(app.renderStroke).join('')}</svg></button>`;
};
const meetingItem = meeting => {
  const open = app.openTasksOf(meeting),
    day = meeting.d < app.state.today ? app.shortDay(meeting.d) : app.shortDate(meeting.d);
  return `<button class="r mm" data-a="${app.goTo('meet', meeting.id)}"><span class="at">${day}<i>${meeting.h || ''}</i></span><span class="h">${rowInk(meeting)}</span><small>${open ? `<span>${open} à faire</span>` : ''}${app.inkBottom(meeting.id) ? app.noteIcon(1) : ''}${meeting.place ? `<b>${meeting.place}</b>` : ''}</small></button>`;
};

export const notePages = {
  notes() {
    const filter = app.notesFilter.f,
      notes = app
        .allNotes()
        .filter(note => filter == 'all' || note.f == filter)
        .sort((a, b) => b.d.localeCompare(a.d));
    return (
      pageTitle('Notes', count(notes.length, 'note')) +
      noteTabs(filter) +
      (notes.map(noteCard).join('') || emptyText('Aucune note ici.'))
    );
  },

  meets() {
    const { G: groups, up: coming, old: past } = app.groupMeetings('all');
    return (
      pageTitle('Réunions', `${coming} à venir, ${count(past, 'passée')}`) +
      noteTabs('m', true) +
      ([...groups].map(([title, list]) => section(title, list.map(meetingItem).join(''))).join('') ||
        emptyText('Aucune réunion.'))
    );
  },

  meet(id) {
    const meeting = app.state.meets.find(m => m.id == id),
      tasks = app.state.items.filter(i => i.src?.z == id);
    return (
      backButton(
        `${app.shortDay(meeting.d)}${meeting.h ? ', ' + meeting.h : ''}`,
        app.goTo('day', meeting.d),
      ) +
      pageTitle(app.renderInk(meeting, 30)) +
      (meeting.place ? tabs([[app.placeLabel(meeting.place, 12), app.goTo('proj', meeting.place)]]) : '') +
      (notePage(id, 260) || emptyNote('m', id)) +
      section('Sorti de cette réunion', taskRows(tasks, { showDate: true }))
    );
  },

  find() {
    return (
      pageTitle('Chercher') +
      `<label class="fld"><input id="q" type="search" value="${escapeHtml(app.query)}" placeholder="Chercher un mot" autocomplete="off" aria-label="Chercher un mot"></label><div id="ocr"></div><div id="hits">${app.renderHits()}</div>`
    );
  },
};
