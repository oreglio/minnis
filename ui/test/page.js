// La page de l'app, plus une porte pour les essais qui parlent directement à la logique (tests/t43.py, tests/t52.py).
import '../src/main.js';
import { actions } from '../src/actions/registry.js';
import { addDays, mondayOf } from '../src/lib/dates.js';
import { pages } from '../src/pages/index.js';
import { session } from '../src/state/session.js';
import { findDamage } from '../src/state/integrity.js';
import { save, state } from '../src/state/store.js';
import { lateTasks, openPlaceTasks, tasksOfDay, tasksOfWeek } from '../src/tasks/queries.js';
import { postponedCount, weekOf } from '../src/tasks/schedule.js';
import { render } from '../src/ui/refresh.js';

globalThis.folio_test = {
  actions,
  addDays,
  findDamage,
  lateTasks,
  mondayOf,
  openPlaceTasks,
  pages,
  postponedCount,
  render,
  save,
  session,
  get state() {
    return state;
  },
  tasksOfDay,
  tasksOfWeek,
  weekOf,
};
