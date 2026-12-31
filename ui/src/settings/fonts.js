import { remote } from '../platform/env.js';
import { state } from '../state/store.js';

// Typeface of the interface. The web follows the tablet, unless chosen on the device. Handwriting is not
// affected.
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
// The one for tasks typed or turned to text: Caveat at first, then the same list
export const INK_FONTS = [
  ['', 'Caveat'],
  ...[...APP_FONTS.slice(1), ['manrope', 'Manrope']].sort((a, b) => (a[1] < b[1] ? -1 : 1)),
];
export const fontList = w => (w ? INK_FONTS : APP_FONTS);
export const /* "outfit+": the same one, all in capitals */ fontKey = k => k.replace('+', '');
export const isUppercaseFont = k => k.endsWith('+');
export const fontName = (k, w) => {
  const n = fontList(w).find(x => x[0] == fontKey(k))[1];
  return isUppercaseFont(k) ? n.toUpperCase() : n;
};
export const currentFont = w => {
  const k = (remote ? remote.chosenFont(w) : w ? state.fw : state.fn) || '';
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

// Sizes, in points: one for the interface, one for the text of tasks. Handwriting is not affected.
export const NORMAL_SIZE = 10;
export const SIZES = [9, NORMAL_SIZE, 12];
export const SMALLEST = 8;
export const LARGEST = 16;
// Beyond, the text no longer fits: in the boxes of the interface, or on the lines of tasks
export const largestSize = w => (!w ? 12 : state.rh > 22 ? LARGEST : 13);
export const fitSize = (w, z) => Math.max(SMALLEST, Math.min(largestSize(w), Math.round(+z) || NORMAL_SIZE));
// The web keeps its own: its screen is not the size of the tablet
export const currentSize = w => fitSize(w, remote ? remote.chosenSize(w) : w ? state.zw : state.zf);
