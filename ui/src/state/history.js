import { session } from './session.js';
import { state } from './store.js';

// Copy for Undo: stroke lists are shared, never changed in place
export const snapshot = o =>
  Array.isArray(o)
    ? Array.isArray(o[0]?.p)
      ? o
      : o.map(snapshot)
    : o && typeof o == 'object'
      ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, snapshot(v)]))
      : o;
export const saveUndoPoint = () => {
  session.history.push(snapshot(state));
  if (session.history.length > 40) session.history.shift();
};
