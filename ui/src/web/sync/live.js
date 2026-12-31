// The server holds the question and answers as soon as the tablet has sent something.
import { local } from '../storage.js';
import { openedRecords, vault } from '../vault/vault.js';
import { VaultGone, forgetVault, pull } from './pull.js';
import { isExpired, postQueue } from './queue.js';

const wait = delay => new Promise(resolve => setTimeout(resolve, delay));

// The browser no longer keeps the code opened here: another tab has unlinked this device, or linked it elsewhere
export const leaveIfUnlinked = () => {
  if (!vault.code || local.get('code') == vault.code) return false;
  vault.keys = null;
  stopListening();
  location.reload();
  return true;
};

export const refresh = async () => {
  if (leaveIfUnlinked()) return;
  try {
    await postQueue();
    const fresh = await pull();
    if (vault.started && (fresh || (vault.network == 'ok' && vault.queue.some(isExpired))))
      window.folio?.load(openedRecords());
  } catch (error) {
    if (error instanceof VaultGone) {
      await forgetVault();
      location.reload();
    }
  }
};

let listening = null;
export const listen = async () => {
  if (listening || !vault.started) return;
  const mine = (listening = new AbortController());
  let failures = 0;
  while (listening == mine && vault.keys && !document.hidden) {
    try {
      const seen = vault.position?.at || 0,
        response = await fetch(`/api/wait/${vault.keys.space}?at=${seen}`, {
          headers: { Authorization: 'Bearer ' + vault.keys.read },
          cache: 'no-store',
          signal: mine.signal,
        }),
        body = await response.json();
      if (response.status == 404) {
        await refresh();
        break;
      }
      if (!response.ok) throw Error('network');
      failures = 0;
      if (body.at != seen) {
        await refresh();
        if (vault.position?.at == seen) await wait(2000);
      }
    } catch {
      if (mine.signal.aborted) break;
      await wait(Math.min(60000, 2000 * 2 ** failures++));
    }
  }
  if (listening == mine) listening = null;
};
export const stopListening = () => {
  listening?.abort();
  listening = null;
};

// Every minute as a fallback, every 15 seconds while a request is waiting
export const keepFresh = () => {
  setInterval(() => document.hidden || refresh(), 60000);
  setInterval(() => document.hidden || !vault.queue.length || refresh(), 15000);
  addEventListener('storage', leaveIfUnlinked);
  addEventListener('online', () => {
    stopListening();
    refresh();
    listen();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return stopListening();
    refresh();
    listen();
  });
  listen();
};
