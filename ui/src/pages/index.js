import { dayPages } from './day.js';
import { focusPages } from './focus.js';
import { habitsPages } from './habits.js';
import { homePages } from './home.js';
import { meetingsPages } from './meetings.js';
import { myPages } from './my-pages.js';
import { notebooksPages } from './notebooks.js';
import { notesPages } from './notes.js';
import { placesPages } from './places.js';
import { searchPages } from './search.js';
import { settingsPages } from './settings.js';
import { tasksPages } from './tasks.js';
import { triagePages } from './triage.js';
import { weekPages } from './week.js';
import { weeksPages } from './weeks.js';

export const pages = {
  ...homePages,
  ...dayPages,
  ...focusPages,
  ...triagePages,
  ...notebooksPages,
  ...searchPages,
  ...meetingsPages,
  ...habitsPages,
  ...notesPages,
  ...tasksPages,
  ...weekPages,
  ...weeksPages,
  ...placesPages,
  ...settingsPages,
  ...myPages,
};
