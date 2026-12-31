import { applyCase } from '../../ink/strokes.js';
import { escapeHtml } from '../../lib/text.js';
import { canReadTitle, titleText } from '../../reading/title.js';
import { session } from '../../state/session.js';

// The ink stays above, to be completed or erased; its text is shown here
const content = p => {
  if (!p.asText || !p.e.length) return '';
  const text = titleText(p);
  if (text) return `<b class="raw">${escapeHtml(applyCase(text))}</b>`;
  return { wait: 'Lecture…', none: 'Pas réussi à lire. Ton écriture reste.' }[p.reading] || '';
};
export const readingLine = () => (canReadTitle() ? `<div class="rd">${content(session.popup)}</div>` : '');
