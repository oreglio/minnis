import { app } from '../../app.js';
import { renderSettings } from '../../settings.js';
import { backButton, pageTitle } from '../pieces.js';

export const settingPages = {
  cfg: () => pageTitle('Réglages') + renderSettings(),
  pol: () =>
    backButton('Réglages', app.goTo('cfg', '')) +
    pageTitle('Police', 'Touche une colonne, puis choisis ses polices et leur taille') +
    app.renderFontPicker(),
};
