import { focusActions } from './focus.js';
import { deletionActions } from './meeting-deletion.js';
import { habitsActions } from './habits.js';
import { inboxActions } from './inbox.js';
import { meetingsActions } from './meetings.js';
import { moveActions } from './move.js';
import { myPagesActions } from './my-pages.js';
import { navigationActions } from './navigation.js';
import { notebooksActions } from './notebooks.js';
import { placesActions } from './places.js';
import { readingActions } from './reading.js';
import { actions } from './registry.js';
import { selectionActions } from './selection.js';
import { settingsActions } from './settings.js';
import { syncActions } from './sync.js';
import { tasksActions } from './tasks.js';
import { writingActions } from './writing.js';

export const registerActions = () =>
  Object.assign(
    actions,
    navigationActions,
    tasksActions,
    selectionActions,
    moveActions,
    writingActions,
    readingActions,
    inboxActions,
    meetingsActions,
    deletionActions,
    habitsActions,
    notebooksActions,
    placesActions,
    focusActions,
    settingsActions,
    myPagesActions,
    syncActions,
  );
