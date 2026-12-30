import { renderInk } from '../ink/strokes.js';
import { escapeHtml } from '../lib/text.js';
import { state } from '../state/store.js';

// Noms de carnets, de projets et de listes : tapés, écrits à la main, ou passés en texte.

export const notebookName = (b, z = 10) => (b.n.t ? escapeHtml(b.n.t) : renderName(b.n, z));
export const renderName = (o, z) => renderInk(o || {}, z).replace('class="tw raw"', 'class="tw raw nmt"');
export const placeName = (k, z = 11) => placeNameIn(state, k, z);
export const placeLabel = (k, z) => k + ' ' + placeName(k, z);
export const placeNameIn = (x, k, z = 10) =>
  x.names[k]?.t ? escapeHtml(x.names[k].t) : x.names[k] ? renderName(x.names[k], z) : '';
export const placeButton = (p, f, z = 'Ranger') =>
  `<button class="p" data-a="pick|${f}">${p ? placeLabel(p) : z}&nbsp;&nbsp;▾</button>`;
