import { remote } from '../platform/env.js';
import { state } from '../state/store.js';

// Police de l’interface. Le web suit celle de la tablette, sauf choix fait sur l’appareil. L’écriture n’est pas concernée.
export const APP_FONTS = [
  ['', 'Manrope'],
  ['actor', 'Actor'],
  ['alata', 'Alata'],
  ['alegreya', 'Alegreya Sans'],
  ['atkinson', 'Atkinson'],
  ['average', 'Average Sans'],
  ['barlow', 'Barlow Semi C.'],
  ['cal', 'Cal Sans'],
  ['carrois', 'Carrois Gothic'],
  ['inter', 'Inter'],
  ['literata', 'Literata'],
  ['momo', 'Momo Trust'],
  ['outfit', 'Outfit'],
  ['playwrite', 'Playwrite FR'],
  ['plexmono', 'Plex Mono'],
  ['plexcond', 'Plex Sans C.'],
  ['schibsted', 'Schibsted'],
];
// Celle des tâches tapées ou passées en texte : Caveat au départ, puis les mêmes
export const INK_FONTS = [
  ['', 'Caveat'],
  ...[...APP_FONTS.slice(1), ['manrope', 'Manrope']].sort((a, b) => (a[1] < b[1] ? -1 : 1)),
];
export const fontList = w => (w ? INK_FONTS : APP_FONTS);
export const /* « outfit+ » : la même, tout en majuscules */ fontKey = k => k.replace('+', '');
export const isUppercaseFont = k => k.endsWith('+');
export const fontName = (k, w) => {
  const n = fontList(w).find(x => x[0] == fontKey(k))[1];
  return isUppercaseFont(k) ? n.toUpperCase() : n;
};
export const currentFont = w => {
  const k = (remote ? remote.font(w) : w ? state.fw : state.fn) || '';
  return fontList(w).some(x => x[0] == fontKey(k)) ? k : '';
};
export const fontFamily = (k, w) => {
  const u = !w && isUppercaseFont(k);
  k = fontKey(k);
  return u
    ? 'C-' + (k || 'manrope')
    : !k
      ? w
        ? 'Caveat'
        : 'Manrope'
      : k == 'manrope'
        ? 'Manrope'
        : 'F-' + k;
};
