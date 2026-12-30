import { isEnglish } from '../language.js';
import { vault } from '../vault/vault.js';

const lastUpdate = () => {
  if (!vault.position?.at) return '';
  const date = new Date(vault.position.at),
    english = isEnglish(),
    locale = english ? 'en-GB' : 'fr-FR',
    time = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() == new Date().toDateString())
    return english ? `up to date at ${time}` : `à jour à ${time}`;
  const day = date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  return english ? `up to date on ${day} at ${time}` : `à jour le ${day} à ${time}`;
};

const statusText = () => {
  if (vault.busy && !vault.position) return '…';
  const waiting = vault.queue.length;
  return (
    (vault.network == 'off' ? (isEnglish() ? 'offline, ' : 'hors ligne, ') : '') +
    lastUpdate() +
    (waiting ? `, ${waiting} ${isEnglish() ? 'waiting' : 'en attente'}` : '')
  );
};

export const paintStatus = () => {
  for (const element of document.querySelectorAll('.maj')) element.textContent = statusText();
};
