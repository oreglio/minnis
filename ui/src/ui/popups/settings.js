import { LANGUAGES, knownLanguage } from '../../i18n/languages.js';
import { native } from '../../platform/env.js';
import { readingLanguage } from '../../reading/language.js';
import { state } from '../../state/store.js';
import { renderPill } from '../components.js';

const line = (label, pills) => `<div class="ln"><b>${label}</b><div class="ps">${pills}</div></div>`;
const close = `<div class="go">${renderPill('Fermer', 'popx')}</div>`;

// What the page shows: hiding erases nothing
export const sectionsPopup = () => {
  const shown = key =>
      renderPill('Affichés', `cfg|${key}|`, !state[key]) +
      renderPill('Masqués', `cfg|${key}|1`, !!state[key]),
    habits = state.hbv ? (state.hbt ? '2' : '1') : '';
  return `<h3>Sections</h3>${line('Projets', shown('hp'))}${line(
    'Habitudes',
    [
      ['2', 'Onglet en bas'],
      ['1', 'Dans Tâches'],
      ['', 'Masquées'],
    ]
      .map(([k, t]) => renderPill(t, 'hbv|' + k, k == habits))
      .join(''),
  )}${line('Carnets', shown('hc'))}<div class="empty">Masquer n’efface rien : tout revient quand tu réaffiches.</div>${
    state.hc ? '<div class="empty">Seul le carnet ouvert est affiché.</div>' : ''
  }${close}`;
};

export const languagePopup = () => {
  const chosen = knownLanguage(state.lang),
    read = native && readingLanguage();
  return `<h3>Langue</h3><div class="ps lgs">${Object.entries(LANGUAGES)
    .map(([code, { name }]) =>
      renderPill(`<span class="raw">${name}</span>`, 'cfg|lang|' + code, code == chosen),
    )
    .join('')}</div>${
    read && read != chosen
      ? `<div class="empty">Ton écriture est lue en <span class="raw">${LANGUAGES[read].name}</span>.</div><div class="ps">${renderPill(
          `Lire en <span class="raw">${LANGUAGES[chosen].name}</span>`,
          'rdlang',
        )}</div><div class="empty">Un téléchargement d’environ 20 Mo. Ce qui est déjà lu ne change pas.</div>`
      : ''
  }${close}`;
};
