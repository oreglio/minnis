import { native, remote } from '../platform/env.js';
import { session } from '../state/session.js';
import { save, state } from '../state/store.js';
import { syncStatus, updateStatus } from '../sync/status.js';

export const syncActions = {
  ro(x) {
    remote?.act(x);
  },
  radd(k, q, p) {
    remote?.form(k, q, p);
  },
  rnote(k, id) {
    remote?.note(k, id);
  },
  rmove(id) {
    remote?.move(id);
  },
  rpri(id) {
    remote?.pri(+id);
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
  // Il reste toujours au moins un carnet envoyé ; pour tout retirer, on arrête la synchro
  syl(v) {
    native.syncLive(v == '1');
  },
  syb(id) {
    const o = new Set(syncStatus().off);
    o.has(id) ? o.delete(id) : o.add(id);
    if (state.books.some(b => !o.has(b.id))) native.syncOff(JSON.stringify([...o]));
  },
};
