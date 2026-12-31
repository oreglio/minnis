import { actions } from '../actions/registry.js';
import {
  habitMonths,
  habitTotals,
  habitsBetween,
  habitsForGrid,
  hasHabitTab,
  isPausedBy,
  nextHabitLabel,
} from '../habits/habits.js';
import {
  habitMonth,
  habitPauseNote,
  habitSchedule,
  habitStatsRow,
  habitWeek,
  habitWeekHead,
} from '../habits/view.js';
import {
  addTranslations,
  dayNames,
  dayNumber,
  isTranslated,
  language,
  longDayNames,
  monthNames,
  translate,
  translateTree,
} from '../i18n/language.js';
import { LANGUAGES } from '../i18n/languages.js';
import { boundsOf, inkOf, readTextOf, renderInk, renderStroke } from '../ink/strokes.js';
import { inkBottom, renderZone } from '../ink/zones.js';
import { groupMeetings, openTasksOf } from '../meetings/meetings.js';
import { notebookName, placeLabel, placeName } from '../notebooks/names.js';
import { activePlaces, allPlaces, shownPlaces } from '../notebooks/places.js';
import { currentDate, remote } from './env.js';
import { refreshSearch, renderHits } from '../reading/search.js';
import { renderFontPicker } from '../settings/font-picker.js';
import { currentFont, fontName } from '../settings/fonts.js';
import { shortDate, shortDay, weekLabel } from '../state/date-labels.js';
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
  notesOfDay,
  sortTasks,
  sourceMeeting,
  sourceNotes,
  tasksOfDay,
  tasksOfWeek,
} from '../tasks/queries.js';
import { doneToggle, noteIcon } from '../tasks/rows.js';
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

const PLACE_VIEWS = { bl: 'B', proj: 'P' };
// The list on screen may have received another number from the tablet, or have been deleted there
const followPlace = createdBy => {
  const [name, code] = state.view,
    kind = PLACE_VIEWS[name];
  if (!kind || (createdBy ? state.names[code]?.o == createdBy : state.names[code])) return;
  const same = createdBy && Object.keys(state.names).find(k => state.names[k].o == createdBy);
  state.view = same ? [name, same] : ['hub', kind];
};
export function connectRemote() {
  if (remote) {
    remote.connect({
      get state() {
        return state;
      },
      get query() {
        return session.query;
      },
      get popup() {
        return session.popup;
      },
      get notesFilter() {
        return session.notesFilter;
      },
      get longDayNames() {
        return longDayNames;
      },
      get dayNames() {
        return dayNames;
      },
      get monthNames() {
        return monthNames;
      },
      actions,
      activePlaces,
      allNotes,
      allPlaces,
      applyOperation,
      boundsOf,
      currentFont,
      currentNotebook,
      doneToggle,
      fontName,
      goTo,
      groupMeetings,
      habitMonth,
      habitMonths,
      habitPauseNote,
      habitSchedule,
      habitStatsRow,
      habitTotals,
      habitWeek,
      habitWeekHead,
      habitsBetween,
      habitsForGrid,
      hasHabitTab,
      hasNotes,
      inkBottom,
      inkOf,
      isPausedBy,
      isShownInLists,
      isWeekLate,
      nextHabitLabel,
      noteIcon,
      notebookData,
      notebookName,
      notesOfDay,
      openTasksOf,
      placeLabel,
      placeName,
      postponedCount,
      postponedLabel,
      rawWhen,
      readTextOf,
      render,
      renderFontPicker,
      renderHits,
      renderInk,
      renderPill,
      renderStroke,
      renderZone,
      repeatLabel,
      shortDate,
      shortDay,
      sortTasks,
      sourceMeeting,
      sourceNotes,
      taskHistory,
      tasksOfDay,
      tasksOfWeek,
      dayNumber,
      isTranslated,
      languages: LANGUAGES,
      languageCode: () => language,
      shownPlaces,
      translate,
      translateTree,
      weekLabel,
      weekOf,
      whenLabel,
      whenOf,
    });
    addTranslations('en', remote.translations);
    applyPendingOperations();
    // New data: keep the notebook and the page open on this device
    window.folio = {
      load(l) {
        const v = state.view,
          b = state.book,
          k = state.back,
          createdBy = PLACE_VIEWS[v[0]] && state.names[v[1]]?.o;
        replaceState(remote.prepareState(unpackRecords(l) || createEmptyState(), currentDate()));
        fillMissingFields();
        applyPendingOperations();
        if (b != state.book && state.books.some(x => x.id == b)) actions.open(b);
        if (state.book == b) {
          state.view = v;
          state.back = k;
          followPlace(createdBy);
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
  // On the web, each device opens the notebook it was showing
  if (remote) {
    const b = state.books.find(b => b.id == remote.lastNotebook());
    if (b && !b.arch && b.id != state.book) {
      actions.open(b.id);
      state.view = ['home', ''];
    }
  }
}
