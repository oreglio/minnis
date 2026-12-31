import { hasHabitTab } from '../habits/habits.js';
import { renderInk } from '../ink/strokes.js';
import { addDays, mondayOf } from '../lib/dates.js';
import { notebookName, placeButton } from '../notebooks/names.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { whenLabel } from '../tasks/schedule.js';

export const selectedPlaces = new Set();
export const goTo = (...a) => 'go|' + a.join('|');
export const renderHeader = (e, t, s, tabs = '') =>
  `<div class="eye">${state.hc ? '' : `<button data-a="bks" class="bk" aria-haspopup="dialog">${notebookName(currentNotebook())} ▾</button>`}${currentNotebook().arch ? 'archivé / ' : ''}${e}</div><h2>${t}</h2><div class="sub">${s || ''}</div><div class="tabs">${tabs}</div>`;
export const renderPill = (l, a, on, c = '') =>
  `<button class="p ${on ? 'on' : ''} ${c}" data-a="${a}">${l}</button>`;
export const weekTabs = (m, n) =>
  renderPill('Semaine', goTo('week', m), n == 'week') + renderPill('Bilan', goTo('rev', m), n == 'rev');
export const viewTabs = n =>
  n == 'hab' && hasHabitTab()
    ? ''
    : [
        ['all', 'Tâches'],
        ['meets', 'Réunions'],
        ['notes', 'Notes'],
        ...(state.hbv && !hasHabitTab() ? [['hab', 'Habitudes']] : []),
      ]
        .map(([k, t]) => renderPill(t, goTo(k, ''), k == n))
        .join('');
export const KIND_NAMES = {
  t: 'Tâche',
  d: 'Décision',
  n: 'Note',
};
export const KIND_HELP = {
  t: 'À faire. Se coche, et se reporte toute seule tant qu’elle n’est pas faite.',
  d: 'Rien à faire, à retrouver. Va dans Décisions, au jour, à la semaine et au projet, et dans le bilan.',
  n: 'Une info à garder. Va dans Notes, au jour et au projet.',
};
export const renderMonthPanel = root => {
  const rail = root.querySelector('.rail'),
    wide = session.calendarWide,
    zoom = session.calendarZoom,
    toggle = `<button class="p month-toggle" data-a="calrail" aria-controls="month-panel" aria-expanded="${!wide}" aria-label="${wide ? 'Afficher le panneau' : 'Masquer le panneau'}">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
        <rect x="2" y="3" width="20" height="18" rx="2"/>
        <path d="M16 4v16M${wide ? '11 8l-4 4 4 4' : '7 8l4 4-4 4'}"/>
      </svg></button>`;
  rail.id = 'month-panel';
  if (wide) {
    root.querySelector('.col').insertAdjacentHTML('beforeend', toggle);
    return;
  }
  rail.insertAdjacentHTML('afterbegin', toggle);
  rail.insertAdjacentHTML(
    'beforeend',
    `<section class="month-zoom" aria-label="Zoom">
      <b>Zoom</b>
      <button class="p" data-a="calzoom|10" aria-label="Agrandir les cases" ${zoom == 200 ? 'disabled' : ''}>+</button>
      <output>${zoom}%</output>
      <button class="p" data-a="calzoom|-10" aria-label="Réduire les cases" ${zoom == 100 ? 'disabled' : ''}>−</button>
      <button class="p" data-a="calzoom" aria-pressed="${zoom == 100}">Ajuster à la page</button>
    </section>`,
  );
};

export const renderTools = () => {
  const pen = '<path d="M4 15l1-4L13 3l3 3-8 8z" stroke-width="1.4"/>',
    l = state.tool == 'lasso';
  return [
    [
      'nib|0',
      'Stylo normal',
      pen + '<path d="M4 18.4h12" stroke-width="1"/>',
      state.tool == 'pen' && !state.bold,
    ],
    [
      'nib|1',
      'Stylo gras',
      pen + '<path d="M4 18h12" stroke-width="3.4"/>',
      state.tool == 'pen' && state.bold,
    ],
    [
      'nib|l',
      'Lasso : entourer pour sélectionner ou gommer',
      '<path d="M7 14.5C3.5 13.6 2 11.4 2 9c0-3.600 3.600-6 8-6s8 2.400 8 6-3.600 6-8 6" stroke-width="1.6" stroke-dasharray="3 2.600"/><path d="M7.500 15c-1.800 1-1.300 2.600.200 2.700 1.500.1 1.300 1.500.3 1.900" stroke-width="1.6"/>',
      l,
    ],
    [
      'nib|a',
      'Passer en texte ce que j’écris',
      '<text x="10" y="15" text-anchor="middle" font-size="14" font-weight="600" fill="currentColor" stroke="none" style="text-transform:none">Aa</text>',
      !!state.aa,
    ],
  ]
    .map(
      ([a, t, d, on]) =>
        `<button class="p ${on ? 'on' : ''}" data-a="${a}" aria-label="${t}" aria-pressed="${!!on}"><svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg></button>`,
    )
    .join('');
};
export const renderLassoSheet = () => {
  const n = state.today,
    o = session.lassoDraft;
  return `<div class="sheet"><div class="bigink" style="margin:0;height:calc(38*var(--u))">${renderInk(o, 30)}</div><div class="lab">En faire</div><div class="ps">${[
    ['t', 'Une tâche'],
    ['d', 'Une décision'],
    ['n', 'Une note'],
  ]
    .map(([k, l]) => renderPill(l, 'opt|k|' + k, o.k == k))
    .join(
      '',
    )}${renderPill('Rattacher à une tâche ▾', 'pickt')}</div><div class="lab">Ranger dans</div><div class="ps">${placeButton(o.place, 'opt', 'Sans projet')}</div><div class="lab">La revoir</div><div class="ps">${[['Aujourd’hui', n], ['Demain', addDays(n, 1)], ...(o.k == 't' ? [['Cette semaine', 'W' + mondayOf(n)]] : []), ['Sans date', '']].map(([l, d]) => renderPill(l, 'opt|due|' + d, (o.due || '') == d)).join('')}${(x => renderPill((x ? whenLabel(o.due) : 'Autre date') + ' ▾', 'dpick|opt', x))(!!o.due && ![n, addDays(n, 1), 'W' + mondayOf(n)].includes(o.due))}</div><div class="go"><button class="p" data-a="cancel">Annuler</button><button class="p" data-a="erz">Gommer</button><button class="p on" data-a="make">Créer</button></div></div>`;
};
