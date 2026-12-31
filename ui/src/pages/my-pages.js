import { composePage } from './compose.js';
import { dayPages } from './day.js';
import { currentFont, fontName } from '../settings/fonts.js';
import {
  BLOCKS,
  PROFILES,
  chosenBlocks,
  currentProfile,
  hiddenBlocks,
  isSectionHidden,
  isUsual,
} from '../settings/my-pages.js';
import { state } from '../state/store.js';
import { goTo, renderHeader, renderPill } from '../ui/components.js';

// The real page, small and without its buttons: nothing in it can be touched or written on
const preview = page => {
  const { view } = state;
  let html;
  try {
    state.view = page == 'day' ? ['day', state.today] : ['home', ''];
    html = page == 'day' && isUsual('day') ? dayPages.dash() : composePage(page).html;
  } finally {
    state.view = view;
  }
  html = html.replace(/ (data-[a-z]+|id|aria-label|role)="[^"]*"/g, '').replaceAll('class="zone"', '');
  return `<div class="pvw" inert aria-hidden="true"><div class="pg" style="--rh:${state.rh};--pw:${state.pw}"><div class="pvc">${html}</div></div></div>`;
};
const isTight = page => {
  const { view } = state;
  try {
    state.view = page == 'day' ? ['day', state.today] : ['home', ''];
    return !(page == 'day' && isUsual('day')) && composePage(page).tight;
  } finally {
    state.view = view;
  }
};

const blockLine = (page, k, n, last) => {
  const [name, about] = BLOCKS[k],
    on = n >= 0,
    waits = isSectionHidden(k),
    arrow = (label, by, off) =>
      `<button class="p" data-a="pgmv|${page}|${k}|${by}" aria-label="${label}" ${off ? 'disabled' : ''}>${by < 0 ? '↑' : '↓'}</button>`;
  return `<div class="blk ${on && !waits ? '' : 'off'}"><button data-a="${waits ? 'sec' : `pgtg|${page}|${k}`}" aria-pressed="${on && !waits}"><span class="bx t ${on && !waits ? 'on' : ''}">${on && !waits ? '✓' : ''}</span><span><b>${name}</b><small>${waits ? 'à afficher d’abord dans Sections' : about}</small></span></button>${on && !waits ? arrow('Monter', -1, !n) + arrow('Descendre', 1, n == last) : ''}</div>`;
};

export const myPages = {
  // mine|home or mine|day
  mine(a) {
    const page = a == 'day' ? 'day' : 'home',
      on = chosenBlocks(page),
      count = on.filter(k => !isSectionHidden(k)).length,
      profile = currentProfile(),
      ln = (t, h) => `<div class="ln"><b>${t}</b><div class="ps">${h}</div></div>`;
    return (
      renderHeader(
        'RÉGLAGES',
        'Mes pages',
        'Touche un bloc pour l’afficher ou le masquer. Rien n’est effacé.',
        renderPill('‹ Réglages', goTo('cfg', '')),
      ) +
      `<div class="prof">${Object.entries(PROFILES)
        .map(
          ([k, { name, about }]) =>
            `<button data-a="pgpf|${k}" class="${k == profile ? 'on' : ''}" aria-pressed="${k == profile}"><b>${name}</b><span>${about}</span></button>`,
        )
        .join(
          '',
        )}</div><div class="pged"><div><div class="ps">${renderPill('Accueil', goTo('mine', 'home'), page == 'home')}${renderPill('Aujourd’hui', goTo('mine', 'day'), page == 'day')}<span class="cnt">${profile ? '' : '<span>sur mesure</span>, '}<span>${count} bloc${count > 1 ? 's' : ''}</span></span></div>${[
        ...on.map((k, n) => blockLine(page, k, n, on.length - 1)),
        ...hiddenBlocks(page).map(k => blockLine(page, k, -1)),
      ].join('')}</div><div>${preview(page)}<div class="empty">${
        isTight(page)
          ? 'La page est pleine. Masque un bloc pour garder assez de lignes.'
          : 'Aperçu en direct. Moins de blocs, plus de lignes pour écrire.'
      }</div>${renderPill('Voir la page ›', page == 'day' ? goTo('day', state.today) : goTo('home', ''), 1, 'wide')}</div></div><section class="grp">${ln(
        'Ouvrir sur',
        [
          ['', 'Accueil'],
          ['day', 'Aujourd’hui'],
          ['week', 'Semaine'],
          ['last', 'Dernière page'],
        ]
          .map(([v, t]) => renderPill(t, 'cfg|op|' + v, (state.op || '') == v))
          .join(''),
      )}<div class="empty">À la première ouverture du jour. Ensuite, Minnis reprend là où tu étais.</div>${ln(
        'Police',
        renderPill(
          `<span class="raw">${fontName(currentFont())} + ${fontName(currentFont(1), 1)}</span>&nbsp;›`,
          goTo('pol', ''),
        ),
      )}</section>`
    );
  },
};
