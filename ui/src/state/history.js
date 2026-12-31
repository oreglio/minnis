import { session } from './session.js';
import { state } from './store.js';

// Copy for Undo: stroke lists are shared, never changed in place
export const snapshot = o => {
  if (!o || typeof o != 'object') return o;
  if (Array.isArray(o)) return Array.isArray(o[0]?.p) ? o : o.map(snapshot);
  const copy = { ...o };
  for (const k in copy) if (Object.hasOwn(copy, k) && typeof copy[k] == 'object') copy[k] = snapshot(copy[k]);
  return copy;
};
export const saveUndoPoint = () => {
  session.history.push(snapshot(state));
  if (session.history.length > 40) session.history.shift();
};
