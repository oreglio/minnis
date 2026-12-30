// Requests (tick, add, move…): sealed here, left on the server, carried out by the tablet.
// They stay in the queue until the tablet confirms them.
import { app } from '../app.js';
import { warn, warnNotSaved } from '../forms/dialog.js';
import { isEnglish } from '../language.js';
import { toHex } from '../vault/code.js';
import { sealRequest } from '../vault/crypto.js';
import { database, transaction } from '../vault/database.js';
import { vault } from '../vault/vault.js';
import { paintStatus } from './status-line.js';

const LIFETIME = 30 * 864e5;
export const isExpired = entry => entry.at < Date.now() - LIFETIME;

// True only if the queue really is written on this device
const storeQueue = async () => {
  try {
    if (!(await database)) return false;
    await transaction('readwrite', (_items, state) =>
      state.put(
        vault.queue.map(({ id, v, sent, at }) => ({ id, v, sent, at })),
        'q',
      ),
    );
    return true;
  } catch {
    return false;
  }
};

let posting = false;
export const postQueue = async () => {
  if (posting || !vault.keys) return;
  posting = true;
  const keys = vault.keys;
  try {
    for (const entry of [...vault.queue]) {
      if (entry.sent) continue;
      const response = await fetch('/api/op/' + keys.space, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + keys.post, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: entry.id, v: entry.v }),
      });
      if (!response.ok || vault.keys != keys) break;
      entry.sent = 1;
      await storeQueue();
    }
  } catch {
  } finally {
    posting = false;
  }
};

// Returns the request's number, or false if it could be kept nowhere
export const sendRequest = async fields => {
  const request = { id: toHex(crypto.getRandomValues(new Uint8Array(16))), at: Date.now(), ...fields },
    keys = vault.keys,
    sealed = await sealRequest(keys.key, request);
  if (vault.keys != keys) return false;
  const entry = { id: request.id, v: sealed, at: Date.now(), request };
  vault.queue.push(entry);
  // Nothing shows as noted before it is stored here or, failing that, received by the server
  if (!(await storeQueue())) {
    await postQueue();
    if (!entry.sent) {
      vault.queue = vault.queue.filter(x => x != entry);
      warnNotSaved();
      return false;
    }
  }
  if (vault.keys != keys) return false;
  app.applyOperation(request, 1);
  app.render();
  paintStatus();
  postQueue();
  return request.id;
};

// Removes what the tablet has done. What waited too long will be refused: give the text back rather than drop it.
export const settleQueue = doneIds => {
  const before = vault.queue.length,
    left = vault.queue.filter(entry => !doneIds.includes(entry.id)),
    lost = left.filter(isExpired);
  vault.queue = left.filter(entry => !isExpired(entry));
  if (vault.queue.length != before) {
    storeQueue();
    paintStatus();
  }
  if (lost.length)
    warn(
      isEnglish()
        ? 'Waited more than 30 days, the tablet never received:'
        : 'En attente depuis plus de 30 jours, jamais reçu par la tablette :',
      lost.map(entry => '• ' + (entry.request.t || (isEnglish() ? 'a change' : 'une modification'))),
    );
};
