import { actions } from './registry.js';
import { addDays, mondayOf } from '../lib/dates.js';
import { shortDay } from '../state/date-labels.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { removeItems } from '../tasks/remove.js';
import { moveToPlace, schedule, setDone, whenLabel } from '../tasks/schedule.js';

export const selectionActions = {
  // Copie une ligne dans un autre carnet avec sa note ; l’origine reste un lien vers l’ancien carnet
  carry(i, from, to, keep) {
    const c = {
        ...i,
        id: ++state.n,
      },
      far = o => {
        if (!o.src || keep?.has(o.src.z)) return o;
        const l = from.zones[o.src.z]?.filter(e => o.src.ids.includes(e.i)),
          q = {
            ...o,
            e: l?.length ? l : o.e,
            from: {
              b: from.id,
              z: o.src.z,
              d: from.meets.find(m => m.id == o.src.z)?.d || state.today,
            },
          };
        delete q.src;
        return q;
      };
    const q = far(c);
    if (q.links) q.links = q.links.map(far);
    if (from.zones['i' + i.id]) to.zones['i' + q.id] = from.zones['i' + i.id];
    const o = from.ocr?.['x' + i.id];
    if (o) (to.ocr ??= {})['x' + q.id] = o;
    to.items.push(q);
    return q;
  },
  mv() {
    session.popup = {
      t: 'mv',
    };
  },
  mvgo(id) {
    saveUndoPoint();
    const to = state.shelf[id],
      f = {
        ...state,
        id: state.book,
      },
      l = state.items.filter(i => session.pickedTasks.has(i.id));
    for (const i of l) {
      const q = actions.carry(i, f, to);
      q.place =
        q.due || q.w
          ? null
          : Object.keys(to.names)
              .filter(k => k[0] == 'B' && !to.names[k].arch)
              .sort()[0];
    }
    removeItems(state, session.pickedTasks);
    session.message = `${l.length} déplacée${l.length > 1 ? 's' : ''} dans l’autre carnet`;
    session.pickedTasks.clear();
    session.popup = null;
  },
  del1() {
    saveUndoPoint();
    state.tool = 'pen';
    removeItems(state, session.pickedTasks);
    session.message = `${session.pickedTasks.size} supprimée${session.pickedTasks.size > 1 ? 's' : ''}`;
    session.pickedTasks.clear();
  },
  tog(id) {
    session.pickedTasks.has(+id) ? session.pickedTasks.delete(+id) : session.pickedTasks.add(+id);
  },
  tognone() {
    session.pickedTasks.clear();
  },
  togall(ids) {
    session.pickedTasks = new Set(ids.split(',').map(Number));
  },
  addt(h) {
    if (session.tasksFilter.f != 'none') session.tasksFilter.f = 'open';
    session.tasksFilter.a = h;
    session.tasksFilter.go = 1;
  },
  tf(k, v) {
    session.tasksFilter[k] = k == 'n' ? +v : v;
    if (k != 'n') session.tasksFilter.n = 0;
  },
  bulk(v, k) {
    saveUndoPoint();
    state.tool = 'pen';
    const l = state.items.filter(i => session.pickedTasks.has(i.id)),
      n = state.today,
      to = v == 'x' ? null : v == 'on' ? k : v == '7' ? addDays(mondayOf(n), 7) : addDays(n, +v || 0);
    for (const i of l) {
      if (v == 'ok') setDone(state, i, 1);
      else if (v == 'place') moveToPlace(i, k);
      else {
        if (i.done && (to || v == 'pri')) setDone(state, i, 0);
        schedule(i, to);
        if (i.done) setDone(state, i, 0);
        if (v == 'pri') {
          i.pri = true;
          i.pt = Date.now();
        }
      }
    }
    const c = l.length,
      e = c > 1 ? 's' : '';
    session.message = `${c} tâche${e} ${v == 'ok' ? 'faite' + e : v == 'place' ? (k ? 'rangée' + e + ' dans ' + k + (k[0] == 'B' ? ', sans date' : '') : 'sortie' + e + ' de sa liste') : v == 'pri' ? 'en priorité aujourd’hui' : v == 'x' ? 'sans date' : 'pour ' + (v == '0' ? 'aujourd’hui' : to[0] == 'W' ? whenLabel(to).toLowerCase().replace(/s(\d)/, 'S$1') : shortDay(to))}`;
    session.pickedTasks.clear();
  },
};
