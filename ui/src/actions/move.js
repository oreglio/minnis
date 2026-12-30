import { actions } from './registry.js';
import { inkInNotebook } from '../ink/strokes.js';
import { extraLines } from '../ink/zones.js';
import { mondayOf } from '../lib/dates.js';
import { root } from '../platform/env.js';
import { shortDay, weekLabel } from '../state/date-labels.js';
import { saveUndoPoint } from '../state/history.js';
import { session } from '../state/session.js';
import { notebookData, state } from '../state/store.js';
import { orderKey, tasksOfDay } from '../tasks/queries.js';
import { removeItems } from '../tasks/remove.js';
import { moveToPlace, schedule, setDone } from '../tasks/schedule.js';

export const moveActions = {
  pkok() {
    saveUndoPoint();
    session.moveCount++;
    let c = 0;
    for (const q of session.movePicks) {
      const [t, b, id] = q.split('|'),
        x = notebookData(b),
        i = t == 'i' && x.items.find(i => i.id == id);
      if (i && i.k == 't') {
        setDone(x, i, 1);
        c++;
      }
    }
    session.movePicks.clear();
    session.moveMessage = c > 1 ? c + ' faites' : c ? 'Faite' : 'Seules les tâches se cochent';
  },
  // Monter dans les priorités ou en redescendre. Une reportée qui monte est pour aujourd’hui.
  pkpri(on) {
    const n = state.today,
      d = state.view[1],
      l = [...session.movePicks]
        .map(q => q.split('|'))
        .filter(q => q[0] == 'i')
        .map(q => notebookData(q[1]).items.find(i => i.id == q[2]))
        .filter(i => i?.k == 't' && !i.pri == !!on),
      c = l.length;
    if (on && tasksOfDay(d).filter(i => i.pri).length + c > 3) {
      session.moveMessage = 'Trois priorités au maximum : redescends-en une';
      return;
    }
    saveUndoPoint();
    session.moveCount++;
    for (const i of l) {
      if (on && i.due < n && !i.done) schedule(i, n);
      i.pri = !!on;
      i.pt = Date.now();
    }
    session.movePicks.clear();
    session.moveMessage = `${c} ${on ? 'en priorité' : 'dans À faire'}`;
  },
  pkdel() {
    saveUndoPoint();
    session.moveCount++;
    const l = [...session.movePicks];
    for (const q of l) actions.rm1(...q.split('|'));
    session.movePicks.clear();
    session.moveMessage = l.length > 1 ? l.length + ' supprimées' : 'Supprimée';
  },
  line(...q) {
    q = q.join('|');
    if (session.moveMode) {
      session.moveCount++;
      return actions.unline(q);
    }
    saveUndoPoint();
    (state.ln ??= {})[q] = extraLines(q) + 1;
    session.grownLine = q;
  },
  unline(q) {
    const n = x => root.querySelectorAll(`[data-a="line|${x}"]`).length;
    if (n(q) < 2) return;
    saveUndoPoint();
    (state.ln ??= {})[q] = extraLines(q) - 1;
  },
  rmend() {
    session.moveMode = false;
    state.tool = 'pen';
  },
  edit() {
    session.moveMode = true;
    session.moveCount = 0;
    session.moveMessage = '';
    session.movePicks.clear();
  },
  pk(...q) {
    q = q.join('|');
    session.moveMessage = '';
    session.movePicks.has(q) ? session.movePicks.delete(q) : session.movePicks.add(q);
  },
  ord(d) {
    d = +d;
    const w = root.querySelector('.row.pk'),
      l = [];
    if (!w) return;
    let a = w;
    while (a.previousElementSibling?.dataset.pk) a = a.previousElementSibling;
    for (; a?.dataset.pk; a = a.nextElementSibling) l.push(+a.dataset.pk.split('|')[2]);
    const id = +w.dataset.pk.split('|')[2],
      x = l.indexOf(id),
      y = x + d;
    if (w.dataset.pk[0] == 'm' || y < 0 || y >= l.length) return;
    saveUndoPoint();
    session.moveCount++;
    l.splice(x, 1);
    l.splice(y, 0, id);
    const k = orderKey(),
      all = session.listContents.find(q => q.includes(id)) || l,
      q = [...l],
      full = all.map(i => (l.includes(i) ? q.shift() : i));
    (state.ord ??= {})[k] = [...(state.ord[k] || []).filter(i => !full.includes(i)), ...full];
  },
  mvto(n, a) {
    const T0 = state.today,
      date = n == 'day' ? a : n == 'week' ? (a == mondayOf(T0) ? T0 : a) : null;
    if (date && date < T0) {
      session.moveMessage = session.message = 'C’est déjà passé : choisis une date à venir';
      if (!session.moveMode)
        session.eraseNotice = {
          t: session.moveMessage,
        };
      session.message = '';
      return;
    }
    if (!session.moveMode)
      for (const i of session.pickedTasks) session.movePicks.add(['i', state.book, i].join('|'));
    saveUndoPoint();
    session.moveCount++;
    let c = 0;
    for (const q of session.movePicks) {
      const [t, b, id] = q.split('|'),
        x = notebookData(b);
      if (t == 'm') {
        const m = x.meets.find(m => m.id == id);
        if (date) {
          m.d = date;
          m.own = 1;
        } else if (b == state.book) m.place = a;
        else continue;
        c++;
        continue;
      }
      let i = x.items.find(i => i.id == id);
      if (!i) continue;
      if (date) {
        if (i.k == 't' && i.done) setDone(x, i, 0);
        schedule(i, n == 'week' && i.k == 't' ? 'W' + a : date);
        if (i.k != 't') i.first = date;
      } else {
        if (b != state.book) {
          const f = {
              ...x,
              id: b,
            },
            o = i;
          i = actions.carry(i, f, state);
          removeItems(x, [o.id]);
        }
        moveToPlace(i, a);
      }
      c++;
    }
    session.movePicks.clear();
    session.moveMessage = `${c} déplacée${c > 1 ? 's' : ''} : ${n == 'week' ? weekLabel(a) : date ? shortDay(date) : a}`;
    if (!session.moveMode) {
      session.pickedTasks.clear();
      session.message = session.moveMessage;
      state.tool = 'pen';
    }
  },
  rm(t, b, id) {
    saveUndoPoint();
    session.moveCount++;
    session.moveMessage = '';
    actions.rm1(t, b, id);
  },
  rm1(t, b, id) {
    session.movePicks.delete([t, b, id].join('|'));
    const x = notebookData(b);
    if (t == 'i') return actions.rmi(x, +id);
    if (!x.meets.some(m => m.id == id)) return;
    // Réunion : ce qui en est sorti reste, avec sa propre copie de l’encre
    for (const i of x.items)
      for (const o of [i, ...(i.links || [])])
        if (o.src?.z == id) {
          o.e = inkInNotebook(x, o);
          delete o.src;
        }
    const ev = x.meets.find(m => m.id == id)?.ev;
    if (ev) state.agx = [...(state.agx || []), b + '|' + ev].slice(-500);
    x.meets = x.meets.filter(m => m.id != id);
    delete x.zones[id];
  },
  rmi(x, id) {
    removeItems(x, [id]);
    session.pickedTasks.delete(id);
  },
};
