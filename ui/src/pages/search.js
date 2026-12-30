import { escapeHtml } from '../lib/text.js';
import { native } from '../platform/env.js';
import { readNext } from '../reading/convert.js';
import { refreshSearch, renderHits, renderReadingBar } from '../reading/search.js';
import { session } from '../state/session.js';
import { renderHeader } from '../ui/components.js';

export const searchPages = {
  find() {
    if (native)
      setTimeout(() => {
        readNext();
        refreshSearch();
      }, 50);
    return (
      renderHeader('TOUS LES CARNETS', 'Chercher', 'Un mot, un nom, un projet') +
      `<label class="fld"><input id="q" type="search" value="${escapeHtml(session.query)}" placeholder="Chercher un mot" autocomplete="off" aria-label="Chercher un mot"></label><div id="ocr">${renderReadingBar()}</div><div id="hits">${renderHits()}</div>`
    );
  },
};
