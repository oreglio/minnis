// Linking this device: the screen that asks for the code, then the first opening.
import { local } from './storage.js';
import { clearAddress } from './settings.js';
import { keepFresh, refresh } from './sync/live.js';
import { forgetVault, openLocalItems, pull } from './sync/pull.js';
import { postQueue } from './sync/queue.js';
import { paintStatus } from './sync/status-line.js';
import { formatCode, normalizeCode } from './vault/code.js';
import { deriveKeys, openRequest } from './vault/crypto.js';
import { readLocalCopy, splitOldQueue } from './vault/database.js';
import { vault } from './vault/vault.js';
import { isPhone } from './phone/phone.js';
import { app } from './app.js';

const $ = selector => document.querySelector(selector);

const redrawWhenSizeChanges = () => {
  let phone = isPhone();
  addEventListener('resize', () => {
    if (isPhone() != phone) {
      phone = !phone;
      app?.render();
    }
  });
};
const openPlanner = () => {
  vault.started = true;
  vault.code = local.get('code');
  document.documentElement.classList.add('app', 'ro');
  $('#lien').remove();
  $('main').hidden = false;
  const script = document.createElement('script');
  script.src = 'app.js';
  script.onload = paintStatus;
  document.body.append(script);
  redrawWhenSizeChanges();
  keepFresh();
};

const showLinkScreen = (message = '') => {
  $('#lien').hidden = false;
  $('#dit').textContent = message;
};
const showForm = message => {
  $('#lien form').hidden = false;
  showLinkScreen(message);
};

const linkWith = async code => {
  $('#code').value = formatCode(code);
  showLinkScreen('Ouverture…');
  vault.keys = await deriveKeys(code);
  $('#lien form').hidden = true;
  try {
    await pull();
  } catch {
    await forgetVault();
    return showForm('Code inconnu. Vérifie-le sur la tablette, dans Réglages puis Synchro.');
  }
  if (vault.network == 'off' && !vault.position) return showForm('Pas de réseau. Réessaie dans un instant.');
  local.set('code', code);
  local.set('vu', vault.keys.space);
  // On a phone the code stays ten minutes in the address: the QR reader's preview and the home screen
  // do not share their storage with the browser
  if (location.hash) setTimeout(clearAddress, 10 * 60000);
  openPlanner();
  postQueue();
};

// Opens what this device already holds, without waiting for the network. False if it cannot be read
const openLocalCopy = async () => {
  await splitOldQueue().catch(() => {});
  const copy = await readLocalCopy().catch(() => null);
  if (!copy?.position || !copy.items.size) return false;
  const queue = [];
  for (const entry of copy.queue)
    try {
      queue.push({ ...entry, request: await openRequest(vault.keys.key, entry.id, entry.v) });
    } catch {}
  try {
    const records = await openLocalItems(copy.items);
    Object.assign(vault, { items: copy.items, records, queue, position: copy.position, network: 'ok' });
  } catch {
    return false;
  }
  openPlanner();
  refresh();
  return true;
};

const openKnown = async code => {
  vault.keys = await deriveKeys(code);
  if (!(await openLocalCopy())) linkWith(code);
};

// Is there really a vault behind this code? Asked before leaving the current one
const checkCode = async code => {
  const { space, read } = await deriveKeys(code),
    response = await fetch(`/api/pull/${space}?e=&since=`, {
      headers: { Authorization: 'Bearer ' + read },
      cache: 'no-store',
    });
  if (!response.ok && response.status != 404) throw Error('network');
  return response.ok;
};

// A link alone never replaces the notebooks of a linked device: anyone can send one. The person decides
const askBeforeSwitching = async (known, next) => {
  await splitOldQueue().catch(() => {});
  const waiting = (await readLocalCopy().catch(() => null))?.queue?.length,
    box = document.createElement('div');
  box.className = 'choix';
  box.innerHTML = `<p>Cet appareil affiche déjà des carnets. Ce lien veut les remplacer par d’autres.</p>
    <p>Continue seulement si ce code vient de ta tablette.${waiting ? ' Ce que tu as ajouté ici et qui n’est pas encore envoyé serait perdu.' : ''}</p>
    <button class="garde">Garder mes carnets</button><button class="autre">Relier aux autres carnets</button>`;
  const [keep, change] = box.querySelectorAll('button');
  $('#lien > p').hidden = $('#lien form').hidden = true;
  $('#lien form').before(box);
  showLinkScreen();
  const close = () => {
    box.remove();
    $('#lien > p').hidden = $('#lien form').hidden = false;
    $('#lien').hidden = true;
  };
  keep.onclick = () => {
    clearAddress();
    close();
    openKnown(known);
  };
  change.onclick = async () => {
    keep.disabled = change.disabled = true;
    showLinkScreen('Ouverture…');
    try {
      if (await checkCode(next)) {
        await forgetVault();
        close();
        return linkWith(next);
      }
      showLinkScreen('Ce code n’existe pas ou plus. Tes carnets n’ont pas bougé.');
    } catch {
      showLinkScreen('Pas de réseau. Tes carnets n’ont pas bougé.');
    }
    keep.disabled = change.disabled = false;
  };
};

export const linkDevice = async () => {
  $('#lien form').addEventListener('submit', e => {
    e.preventDefault();
    const code = normalizeCode($('#code').value);
    code ? linkWith(code) : showLinkScreen('Le code compte 26 lettres et chiffres.');
  });
  addEventListener('hashchange', () => {
    if (normalizeCode(location.hash)) location.reload();
  });
  const fromLink = normalizeCode(location.hash),
    known = local.get('code');
  local.set('lien', null);
  if (location.hash && (!isPhone() || fromLink == known)) clearAddress();
  // A link already used here does not link a second time: the device may have been unlinked,
  // or linked since with a new code
  if (fromLink && fromLink != known && (await deriveKeys(fromLink)).space != local.get('vu')) {
    if (known) return askBeforeSwitching(known, fromLink);
    await forgetVault();
    return linkWith(fromLink);
  }
  if (!known) {
    // Another tab may have written a last copy while this device was being unlinked
    await forgetVault();
    if (fromLink) $('#code').value = formatCode(fromLink);
    return showLinkScreen();
  }
  openKnown(known);
};
