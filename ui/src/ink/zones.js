import { boundsOf, inkOf, renderStroke } from './strokes.js';
import { PAGE_WIDTH } from '../platform/env.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';

// Une note a une seule encre, découpée en pages de PH points de haut : la page n est une fenêtre sur la même liste
export const PAGE_HEIGHT = 462;
export const inkBottom = k => {
  const e = state.zones[k] || [];
  if (!e.length) return 0;
  const b = boundsOf(e);
  return b[1] + b[3] - 2;
};
export const MAX_PAGES = 15;
export const pageCount = k => Math.max(1, Math.ceil(inkBottom(k) / PAGE_HEIGHT), state.zp?.[k] || 1);
export const fullPageLink = k =>
  `<button class="more" data-a="go|note|${k}~1">Pleine page${pageCount(k) > 1 ? `, ${pageCount(k)} pages` : ''} ›</button>`;
export const renderZone = (k, H, pg) => {
  const y0 = pg ? (pg - 1) * PAGE_HEIGHT : 0,
    s = state.bg,
    g = 11,
    id = 'bg' + k;
  let bg = '';
  if (s == 'grid')
    bg = `<pattern id="${id}" width="${g}" height="${g}" patternUnits="userSpaceOnUse"><path d="M${g} 0H0V${g}" fill="none" stroke="#cfcfcf" stroke-width=".5"/></pattern>`;
  if (s == 'dots')
    bg = `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><rect x="6.6" y="6.6" width=".8" height=".8" fill="#1f1f1f" shape-rendering="crispEdges"/></pattern>`;
  if (s == 'lined')
    bg = `<pattern id="${id}" width="400" height="${state.rh}" patternUnits="userSpaceOnUse"><path d="M0 ${state.rh - 0.5}H400" stroke="#b3b3b3" stroke-width=".5"/></pattern>`;
  const mk = [
    ...state.items.filter(i => i.src?.z == k && i.src.ids.length),
    ...state.items.flatMap(i =>
      (i.links || [])
        .filter(l => l.src?.z == k)
        .map(l => ({
          ...l,
          id: i.id,
          k: 't',
          done: i.done,
        })),
    ),
  ]
    .filter(i => inkOf(i).length)
    .map(i => {
      const b = boundsOf(inkOf(i)),
        y = b[1] + b[3] / 2;
      return `<g data-a="go|item|${i.id}" style="cursor:pointer"><rect x="0" y="${y - 13}" width="30" height="26" fill="#fff" fill-opacity="0"/><path d="M26 ${b[1]}V${b[1] + b[3]}" stroke="#1f1f1f" stroke-width="1.6"/><rect x="7" y="${y - 5.5}" width="11" height="11" rx="${i.k == 'n' ? 6 : 1.5}" fill="${i.done ? '#1f1f1f' : '#fff'}" stroke="#1f1f1f" stroke-width="1.2"/></g>`;
    })
    .join('');
  return `<svg class="zone" data-z="${k}" data-free="1" viewBox="0 ${y0} ${PAGE_WIDTH} ${H}" role="img" aria-label="Zone d’écriture">${bg}<rect y="${y0}" width="${PAGE_WIDTH}" height="${H}" fill="${bg ? `url(#${id})` : '#fff'}"/>${mk}${(state.zones[k] || []).map(renderStroke).join('')}${session.eraseNotice?.z?.k == k ? (b => `<rect x="${b[0] - 3}" y="${b[1] - 3}" width="${b[2] + 6}" height="${b[3] + 6}" rx="4" fill="none" stroke="#1f1f1f" stroke-dasharray="4 3"/>`)(boundsOf(session.eraseNotice.z.l)) : ''}${!pg && k != 'cfg' && inkBottom(k) > H ? `<g data-a="go|note|${k}~1" style="cursor:pointer"><rect x="${PAGE_WIDTH - 62}" y="${H - 22}" width="62" height="22" fill="#fff"/><text x="${PAGE_WIDTH - 6}" y="${H - 7}" text-anchor="end" font-size="8" font-weight="600" fill="#1f1f1f">la suite ›</text></g>` : ''}</svg>`;
};
// Lignes vides : S.ln retient, par bloc, l’écart avec le nombre prévu par la mise en page. Il en reste toujours une.
export const lineKey = (k, due, place) => [state.view[0], k, due || '', place || ''].join('|');
export const extraLines = q => state.ln?.[q] || 0;
export const lineCount = (k, due, place, base = 1) => Math.max(1, base + extraLines(lineKey(k, due, place)));
export const renderEmptyLines = (k, due, place, w, base = 1, fill) =>
  Array(lineCount(k, due, place, base))
    .fill(renderEmptyLine(k, due, place, w, lineKey(k, due, place), fill, lineCount(k, due, place, base) < 2))
    .join('');
export const renderEmptyLine = (k, due, place, w = PAGE_WIDTH - 20, q, fill, last = !q) =>
  `<div class="row new ${session.moveMode ? (last ? 'mi last' : 'mi') : ''}">${q ? `<button data-a="line|${q}" aria-label="${session.moveMode ? 'Enlever cette ligne' : 'Ajouter une ligne'}, rester appuyé pour changer de mode"><span class="bx ${k}">${session.moveMode ? '−' : '+'}</span></button>` : `<button tabindex="-1" aria-hidden="true"><span class="bx">${session.moveMode ? '−' : '+'}</span></button>`}<svg class="zone" ${q && !fill ? `data-l="${q}"` : ''} data-new="${k}|${due || ''}|${place || ''}" viewBox="0 0 ${w} ${state.rh}" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Ligne vide, écrire ici"><rect width="${w}" height="${state.rh}" fill="#fff" fill-opacity="0"/></svg></div>`;
export const strokesOnPage = (e, n) =>
  e.filter(y => {
    const b = boundsOf([y]);
    return Math.floor((b[1] + b[3] / 2) / PAGE_HEIGHT) + 1 == n;
  });
