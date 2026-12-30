import { native, remote } from '../platform/env.js';
import { session } from '../state/session.js';
import { save, state } from '../state/store.js';
import { syncStatus, updateStatus } from '../sync/status.js';

export const syncActions = {
  ro(x) {
    remote?.runSetting(x);
  },
  radd(k, q, p) {
    remote?.openAddForm(k, q, p);
  },
  rnote(k, id) {
    remote?.openNoteForm(k, id);
  },
  rmove(id) {
    remote?.openMoveForm(id);
  },
  rpri(id) {
    remote?.togglePriority(+id);
  },
  majp() {
    session.popup = {
      t: 'maj',
    };
    if (updateStatus().on && !updateStatus().name) native.majDo('check');
  },
  majdo(w) {
    save();
    native.majDo(w);
  },
  syp() {
    session.popup = {
      t: 'sync',
    };
  },
  syq(q) {
    session.popup = {
      t: 'sync',
      q,
    };
  },
  sydo(w) {
    native.syncDo(w);
    session.popup = {
      t: 'sync',
    };
  },
  // At least one notebook is always sent; to remove them all, stop the sync
  syl(v) {
    native.syncLive(v == '1');
  },
  syb(id) {
    const o = new Set(syncStatus().off);
    o.has(id) ? o.delete(id) : o.add(id);
    if (state.books.some(b => !o.has(b.id))) native.syncOff(JSON.stringify([...o]));
  },
};
