import { local } from '../storage.js';
import { fromBase64 } from '../vault/code.js';
import { openRecord } from '../vault/crypto.js';
import { transaction } from '../vault/database.js';
import { vault } from '../vault/vault.js';
import { paintStatus } from './status-line.js';

export class VaultGone extends Error {}

// Every page of changes since the last visit. reset: the server starts over, forget what is here.
const download = async keys => {
  const received = new Map();
  let epoch = vault.position?.e || '',
    cursor = vault.position?.cur || '',
    reset = false;
  for (;;) {
    const response = await fetch(`/api/pull/${keys.space}?e=${epoch}&since=${cursor}`, {
        headers: { Authorization: 'Bearer ' + keys.read },
        cache: 'no-store',
      }),
      body = await response.json().catch(() => ({}));
    if (response.status == 404 && body.gone) throw new VaultGone();
    if (!response.ok || !body.cur) throw Error('network');
    if (body.reset) {
      if (received.size || vault.position) received.clear();
      reset = true;
    }
    for (const [id, sealed] of body.items) received.set(id, sealed && fromBase64(sealed));
    epoch = body.e;
    cursor = body.cur;
    if (!body.more) return { received, reset, position: { e: epoch, cur: cursor, at: body.at, w: !!body.w } };
  }
};

// Returns true if there is something new to show
export const pull = async () => {
  if (vault.busy || !vault.keys) return false;
  vault.busy = true;
  const keys = vault.keys;
  paintStatus();
  try {
    const { received, reset, position } = await download(keys);
    if (vault.keys != keys) return false;
    // Everything is checked before it replaces what is on screen
    const items = reset ? new Map() : new Map(vault.items),
      records = reset ? new Map() : new Map(vault.records);
    for (const [id, sealed] of received)
      if (sealed) {
        items.set(id, sealed);
        records.set(id, await openRecord(keys.key, id, sealed));
      } else {
        items.delete(id);
        records.delete(id);
      }
    // Unlinked while this was being opened: nothing may be shown or written any more
    if (vault.keys != keys) return false;
    const before = vault.position,
      whole = reset || vault.copyBehind;
    Object.assign(vault, { items, records, position, network: 'ok' });
    await transaction('readwrite', (stored, state) => {
      if (whole) stored.clear();
      for (const [id, sealed] of whole ? items : received)
        sealed ? stored.put(sealed, id) : stored.delete(id);
      state.put(position, 's');
    }).then(
      () => (vault.copyBehind = false),
      // Refused: the next copy is written whole. Its position alone would hide what is missing from this one
      () => (vault.copyBehind = true),
    );
    return received.size > 0 || reset || !before || before.w != position.w;
  } catch (error) {
    if (error instanceof VaultGone) throw error;
    vault.network = 'off';
    return false;
  } finally {
    vault.busy = false;
    paintStatus();
  }
};

// Opens the local copy. Throws if one record cannot be read: better to download everything again.
export const openLocalItems = async items => {
  const records = new Map();
  await Promise.all(
    [...items].map(async ([id, sealed]) => records.set(id, await openRecord(vault.keys.key, id, sealed))),
  );
  return records;
};

export const forgetVault = async () => {
  Object.assign(vault, {
    keys: null,
    items: new Map(),
    records: new Map(),
    position: null,
    copyBehind: false,
    queue: [],
  });
  local.set('lien', null);
  local.set('code', null);
  await transaction('readwrite', (items, state) => {
    items.clear();
    state.clear();
  }).catch(() => {});
};
