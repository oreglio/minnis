import { readTextOf, renderInk } from '../ink/strokes.js';
import { escapeHtml, matchScore, normalizeText } from '../lib/text.js';
import { native, remote } from '../platform/env.js';
import { readingEntries } from './entries.js';
import { notebookAsReadable } from './readable.js';
import { shortDay } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { renderPill } from '../ui/components.js';

// With the notebooks hidden, only the open one is searched: a tap must not lead to another
const shownEntries = () => readingEntries().filter(e => !state.hc || e.b.id == state.book);
export const searchEntries = () => {
  const w = normalizeText(session.query).split(' ').filter(Boolean);
  if (!w.length) return [];
  return shownEntries()
    .map(e => ({
      e,
      s: Math.min(...w.map(x => matchScore(e.txt + ' ' + e.alt, x))),
    }))
    .filter(x => x.s)
    .sort((a, b) => b.s - a.s || (b.e.d || '').localeCompare(a.e.d || ''))
    .map(x => x.e);
};
export const renderHits = () => {
  const E = shownEntries(),
    mine = E.filter(e => e.mine.length && e.read),
    l = session.query.trim() ? searchEntries() : mine,
    n = Math.floor(300 / 42);
  return (
    `<h3>${session.query.trim() ? `${l.length} résultat${l.length > 1 ? 's' : ''}` : native || remote ? 'Ce que Minnis a lu' : 'Ce que Claude a lu'} <span>${session.query.trim() ? (state.hc ? '' : 'dans tous les carnets') : mine.length ? 'vérifie ici la qualité de lecture' : ''}</span></h3>` +
    (l
      .slice(0, n)
      .map(
        e =>
          `<button class="hit" data-a="jump|${e.b.id}|${e.v[0]}|${e.v[1]}"><span class="ik">${renderInk(
            session.query.trim()
              ? {
                  e: e.e,
                  tx: e.tx,
                  tv: e.tv,
                }
              : {
                  e: e.e,
                },
            24,
          )}</span><small>${escapeHtml(e.t)}${e.p ? ' ' + e.p : ''}${e.d ? ', ' + shortDay(e.d) : ''}${state.books.length > 1 && !state.hc ? ', ' + (e.b.n.t || readTextOf(notebookAsReadable(e.b)) ? escapeHtml(e.b.n.t || readTextOf(notebookAsReadable(e.b))) : 'autre carnet') : ''}</small><em>${e.mine.length ? 'Lu : ' + escapeHtml(e.txt.trim() || 'rien de lisible') : ''}</em></button>`,
      )
      .join('') ||
      `<div class="empty">${session.query.trim() ? 'Rien trouvé. Un mot mal lu peut échapper à la recherche.' : 'Écris quelques lignes dans le carnet, puis reviens ici.'}</div>`) +
    (l.length > n ? `<div class="empty">Et ${l.length - n} de plus : précise ta recherche.</div>` : '')
  );
};
// Without drawing the page again: the keyboard stays open
export const refreshSearch = () => {
  if (state.view[0] != 'find') return;
  document.getElementById('ocr').innerHTML = renderReadingBar();
  document.getElementById('hits').innerHTML = renderHits();
};
export const renderReadingBar = () => {
  if (remote) return '';
  const n = readingEntries().filter(e => !e.read).length,
    st = native && native.reader();
  return (
    (session.readingStatus
      ? `<div class="ocr"><b>${session.readingStatus}</b></div>`
      : st == 'missing'
        ? `<div class="ocr"><div><b>Lire ton écriture, sur la tablette</b><br>À télécharger une seule fois, environ 20 Mo. Tes notes restent ici.</div>${renderPill('Télécharger', 'rdget', 1)}</div>`
        : st == 'loading'
          ? '<div class="ocr"><b>Téléchargement en cours, garde le Wi-Fi…</b></div>'
          : n && !native
            ? `<div class="ocr"><div><b>${n} écrit${n > 1 ? 's' : ''} pas encore lu${n > 1 ? 's' : ''}</b><br>Leur image est envoyée à Claude quand tu touches le bouton.</div>${renderPill('Lire mon écriture', 'read', 1)}</div>`
            : n
              ? `<div class="ocr"><b>${n} écrit${n > 1 ? 's' : ''} à lire</b>${renderPill('Lire', 'rdgo', 1)}</div>`
              : '<div class="ocr"><span>Tout ce que tu as écrit est lu.</span></div>') +
    (session.readingError ? `<div class="empty"><b>${escapeHtml(session.readingError)}</b></div>` : '')
  );
};
