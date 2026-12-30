import { notebookName, placeLabel } from '../notebooks/names.js';
import { allPlaces } from '../notebooks/places.js';
import { nameTextButtons } from '../reading/convert.js';
import { shortDay } from '../state/date-labels.js';
import { notebookData, state } from '../state/store.js';
import { goTo, renderHeader, renderPill } from '../ui/components.js';

export const notebooksPages = {
  books() {
    const n = state.today,
      A = state.books.filter(b => !b.arch),
      Z = state.books.filter(b => b.arch),
      old = [...allPlaces('P'), ...allPlaces('B')].filter(k => state.names[k].arch);
    const c = b => {
      const x = notebookData(b.id),
        t = x.items.filter(i => i.k == 't' && !i.done && !x.names[i.place]?.arch),
        d = t.filter(i => i.due && i.due <= n).length,
        pr = Object.keys(x.names).filter(k => k[0] == 'P' && !x.names[k].arch).length,
        on = b.id == state.book;
      return `<div class="bkc ${on ? 'on' : ''}"><button class="t" data-a="open|${b.id}">${notebookName(b, 20)}<span>${on ? 'Ouvert' : 'Ouvrir ›'}</span></button><p>${d} pour aujourd’hui, ${t.length} tâche${t.length > 1 ? 's' : ''} ouverte${t.length > 1 ? 's' : ''}, ${pr} projet${pr > 1 ? 's' : ''}, ${x.meets.length} réunion${x.meets.length > 1 ? 's' : ''}</p><div class="ps">${renderPill('Continuer dans un nouveau carnet', 'name|+K' + b.id)}${renderPill('Dupliquer', 'dup|' + b.id)}${nameTextButtons('', b.n, 'k' + b.id)}${renderPill('Renommer', 'name|C' + b.id)}${A.length > 1 ? renderPill('Archiver', 'barch|' + b.id) : ''}</div></div>`;
    };
    return (
      renderHeader(
        '',
        'Carnets',
        'Chacun a ses tâches, ses réunions, ses notes et ses projets',
        renderPill('+ Nouveau carnet', 'name|+C'),
      ) +
      `<div class="shelf">${A.map(c).join('')}<h3>Archives <span>tout reste consultable</span></h3>${Z.map(b => `<div class="arc"><button class="n" data-a="open|${b.id}">${notebookName(b, 14)}<small>carnet, archivé ${shortDay(b.arch)}</small></button>${renderPill('Rouvrir', 'barch|' + b.id)}</div>`).join('')}${old.map(k => `<div class="arc"><button class="n" data-a="${goTo(k[0] == 'P' ? 'proj' : 'bl', k)}">${placeLabel(k, 14)}<small>${k[0] == 'P' ? 'projet' : 'liste'}, archivé${k[0] == 'P' ? '' : 'e'} ${shortDay(state.names[k].arch)}</small></button>${renderPill('Rouvrir', 'unarch|' + k)}</div>`).join('')}${Z.length + old.length ? '' : '<div class="empty">Rien d’archivé dans ce carnet.</div>'}</div>`
    );
  },
};
