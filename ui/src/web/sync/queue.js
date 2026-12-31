// Requests (tick, add, move…): sealed here, left on the server, carried out by the tablet.
// They stay in the queue until the tablet confirms them.
import { app } from '../app.js';
import { warn, warnNotSaved } from '../forms/dialog.js';
import { say } from '../language.js';
import { toHex } from '../vault/code.js';
import { sealRequest } from '../vault/crypto.js';
import { database, dropRequests, storeRequest, storeSent } from '../vault/database.js';
import { vault } from '../vault/vault.js';
import { paintStatus } from './status-line.js';

const LIFETIME = 30 * 864e5;
export const isExpired = entry => entry.at < Date.now() - LIFETIME;

// True only if it really is written on this device
const isStored = async work => {
  try {
    if (!(await database)) return false;
    await work();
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
      await isStored(() => storeSent(entry));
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
  if (!(await isStored(() => storeRequest(entry)))) {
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
  const before = vault.queue,
    left = vault.queue.filter(entry => !doneIds.includes(entry.id)),
    lost = left.filter(isExpired);
  vault.queue = left.filter(entry => !isExpired(entry));
  const gone = before.filter(entry => !vault.queue.includes(entry));
  if (gone.length) {
    isStored(() => dropRequests(gone.map(entry => entry.id)));
    paintStatus();
  }
  if (lost.length)
    warn(
      say('En attente depuis plus de 30 jours, jamais reçu par la tablette :'),
      lost.map(entry => '• ' + (entry.request.t || say('une modification'))),
    );
};
