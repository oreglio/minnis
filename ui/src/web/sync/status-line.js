import { dateLocale, say } from '../language.js';
import { vault } from '../vault/vault.js';

const lastUpdate = () => {
  if (!vault.position?.at) return '';
  const date = new Date(vault.position.at),
    time = date.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() == new Date().toDateString()) return say(`à jour à ${time}`);
  return say(
    `à jour le ${date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })} à ${time}`,
  );
};

const statusText = () => {
  if (vault.busy && !vault.position) return '…';
  const waiting = vault.queue.length;
  return (
    (vault.network == 'off' ? say('hors ligne') + ', ' : '') +
    lastUpdate() +
    (waiting ? `, ${waiting} ${say('en attente')}` : '')
  );
};

export const paintStatus = () => {
  for (const element of document.querySelectorAll('.maj')) element.textContent = statusText();
};
