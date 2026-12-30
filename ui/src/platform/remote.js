import { actions } from '../actions/registry.js';
import {
  habitMonths,
  habitStreak,
  habitTotals,
  habitsBetween,
  habitsForGrid,
  hasHabitTab,
  isPausedBy,
  nextHabitLabel,
} from '../habits/habits.js';
import {
  habitBox,
  habitCell,
  habitMonth,
  habitPauseNote,
  habitSchedule,
  habitStatsRow,
  habitWeek,
  habitWeekHead,
} from '../habits/view.js';
import { addTranslations, dayNames, longDayNames, monthNames, translateTree } from '../i18n/language.js';
import { boundsOf, inkInNotebook, inkOf, readTextOf, renderInk, renderStroke } from '../ink/strokes.js';
import { inkBottom, renderZone } from '../ink/zones.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { escapeHtml } from '../lib/text.js';
import { groupMeetings, openTasksOf } from '../meetings/meetings.js';
import { notebookName, placeLabel, placeName } from '../notebooks/names.js';
import { activeNotebooks, activePlaces, allPlaces } from '../notebooks/places.js';
import { pages } from '../pages/index.js';
import { PAGE_WIDTH, currentDate, remote } from './env.js';
import { refreshSearch, renderHits } from '../reading/search.js';
import { renderMonthPicker } from '../settings/calendar.js';
import { renderFontPicker } from '../settings/font-picker.js';
import { currentFont, fontName } from '../settings/fonts.js';
import { longDate, shortDate, shortDay, weekLabel } from '../state/date-labels.js';
import { createEmptyState } from '../state/schema.js';
import { session } from '../state/session.js';
import {
  currentNotebook,
  fillMissingFields,
  notebookData,
  replaceState,
  state,
  unpackRecords,
} from '../state/store.js';
import { applyOperation, applyPendingOperations } from '../sync/operations.js';
import {
  allNotes,
  hasNotes,
  isShownInLists,
  notebookCount,
  notesOfDay,
  openPlaceTasks,
  sortTasks,
  sourceMeeting,
  tasksOfDay,
  tasksOfWeek,
} from '../tasks/queries.js';
import { doneToggle, meetingLink, noteIcon } from '../tasks/rows.js';
import {
  isWeekLate,
  postponedCount,
  postponedLabel,
  rawWhen,
  repeatLabel,
  taskHistory,
  weekOf,
  whenLabel,
  whenOf,
} from '../tasks/schedule.js';
import { goTo, renderPill } from '../ui/components.js';
import { render } from '../ui/refresh.js';

export function connectRemote() {
  if (remote) {
    remote.api = {
      hdP: doneToggle,
      opDo: applyOperation,
      qRaw: rawWhen,
      tr: translateTree,
      get S() {
        return state;
      },
      get q() {
        return session.query;
      },
      P: pages,
      A: actions,
      T: openPlaceTasks,
      el: renderStroke,
      box: boundsOf,
      draw: renderInk,
      ink: inkOf,
      nm: placeName,
      cn: placeLabel,
      bn: notebookName,
      book: currentNotebook,
      data: notebookData,
      codes: activePlaces,
      every: allPlaces,
      sorted: sortTasks,
      shown: isShownInLists,
      dayTasks: tasksOfDay,
      dayKeep: notesOfDay,
      inWeek: tasksOfWeek,
      wOf: weekOf,
      wLate: isWeekLate,
      qOf: whenOf,
      qName: whenLabel,
      sh: shortDay,
      shm: shortDate,
      long: longDate,
      wk: weekLabel,
      add: addDays,
      mon: mondayOf,
      D: parseDate,
      low: inkBottom,
      zone: renderZone,
      pill: renderPill,
      V: goTo,
      esc: escapeHtml,
      month: renderMonthPicker,
      hits: renderHits,
      notesL: allNotes,
      meetL: groupMeetings,
      mopen: openTasksOf,
      hList: habitsBetween,
      hGrid: habitsForGrid,
      hDes: nextHabitLabel,
      hCell: habitCell,
      hMonth: habitMonth,
      hHead: habitWeekHead,
      hWeek: habitWeek,
      hPause: habitPauseNote,
      hPaused: isPausedBy,
      hSum: habitTotals,
      hStats: habitStatsRow,
      hPlan: habitSchedule,
      hMonths: habitMonths,
      hBox: habitBox,
      hRun: habitStreak,
      hTab: hasHabitTab,
      fonts: renderFontPicker,
      fnNow: currentFont,
      fname: fontName,
      txt: readTextOf,
      noted: hasNotes,
      nic: noteIcon,
      repL: repeatLabel,
      meetOf: sourceMeeting,
      mgo: meetingLink,
      active: activeNotebooks,
      inkIn: inkInNotebook,
      render,
      bcount: notebookCount,
      rc: postponedCount,
      ago: postponedLabel,
      bio: taskHistory,
      W: PAGE_WIDTH,
      get JL() {
        return longDayNames;
      },
      get J() {
        return dayNames;
      },
      get M() {
        return monthNames;
      },
      get pop() {
        return session.popup;
      },
      get nf() {
        return session.notesFilter;
      },
      get mf() {
        return session.meetingsFilter;
      },
    };
    addTranslations(remote.en, remote.rx);
    applyPendingOperations();
    // Nouvelles données : on garde le carnet et la page ouverts sur cet appareil
    window.folio = {
      load(l) {
        const v = state.view,
          b = state.book,
          k = state.back;
        replaceState(remote.fit(unpackRecords(l) || createEmptyState(), currentDate()));
        fillMissingFields();
        applyPendingOperations();
        if (b != state.book && state.books.some(x => x.id == b)) actions.open(b);
        if (state.book == b) {
          state.view = v;
          state.back = k;
        }
        state.view[0] == 'find' ? refreshSearch() : render();
      },
    };
    setInterval(() => {
      if (state.today != currentDate()) {
        state.today = currentDate();
        render();
      }
    }, 30000);
  }
}
export function reopenLastNotebook() {
  // Sur le web, chaque appareil rouvre le carnet qu'il montrait
  if (remote) {
    const b = state.books.find(b => b.id == remote.kept?.());
    if (b && !b.arch && b.id != state.book) {
      actions.open(b.id);
      state.view = ['home', ''];
    }
  }
}
