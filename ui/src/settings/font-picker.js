import { language } from '../i18n/language.js';
import {
  LARGEST,
  NORMAL_SIZE,
  SIZES,
  SMALLEST,
  currentFont,
  currentSize,
  fitSize,
  fontFamily,
  fontKey,
  fontList,
  fontName,
  isUppercaseFont,
  largestSize,
} from './fonts.js';
import { remote } from '../platform/env.js';
import { longDate } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { renderPill } from '../ui/components.js';

const TUNE_ICON =
  '<svg viewBox="0 0 24 24" class="tun" aria-hidden="true"><path d="M3 7h10M19 7h2M3 17h2M11 17h10"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg>';
// The three usual sizes, then a ruler for any other. The interface of the phone has its own sizes
const sizeButtons = size =>
  `<span class="tl">Taille</span>${['Petite', 'Normale', 'Grande']
    .map(
      (t, i) =>
        `<button class="p sz z${i} raw ${size == SIZES[i] ? 'on' : ''}" data-a="fnz|${SIZES[i]}" aria-label="${t}" aria-pressed="${size == SIZES[i]}">A</button>`,
    )
    .join(
      '',
    )}<button class="p sz ${session.fontRuler || !SIZES.includes(size) ? 'on' : ''}" data-a="fnr" aria-label="Régler la taille" aria-expanded="${session.fontRuler}">${TUNE_ICON}</button>`;
const sizeRuler = (w, size) => {
  const top = w ? LARGEST : largestSize(0),
    fits = largestSize(w);
  return `<div class="rul">${renderPill('−', 'fnz|' + (size - 1), 0, 'sq')}<div class="tk" style="--n:${top - SMALLEST + 1}">${Array.from(
    { length: top - SMALLEST + 1 },
    (_, i) => SMALLEST + i,
  )
    .map(
      v =>
        `<button class="raw ${v == size ? 'on' : ''}" data-a="fnz|${v}" aria-pressed="${v == size}" ${v > fits ? 'disabled' : ''}><i></i><span>${v}</span></button>`,
    )
    .join('')}</div>${renderPill('+', 'fnz|' + (size + 1), 0, 'sq')}<b class="mm raw">${size} pt</b></div>${
    fits < top ? '<div class="empty">Pour écrire plus gros, choisis Aéré dans Réglages, Lignes.</div>' : ''
  }`;
};

export const renderFontPicker = () => {
  const now = [currentFont(), currentFont(1), currentSize(0), currentSize(1)],
    t = state.today,
    w = session.fontTarget;
  /* each column is a pair, app + tasks: you see what you will get */ session.fontComparison ??= {
    l: [
      [...now],
      [(fontKey(now[0]) == 'outfit' ? '' : 'outfit') + (isUppercaseFont(now[0]) ? '+' : ''), ...now.slice(1)],
    ],
    on: 1,
  };
  const size = fitSize(w, session.fontComparison.l[session.fontComparison.on][2 + w]),
    sized = w || !remote?.isPhone();
  return `<div class="ps fz" role="group">${renderPill('L’app', 'fnw|0', !session.fontTarget)}${renderPill('Les tâches', 'fnw|1', session.fontTarget)}${renderPill('Majuscules', 'fnm', isUppercaseFont(session.fontComparison.l[session.fontComparison.on][session.fontTarget]))}${sized ? sizeButtons(size) : ''}</div>${sized && session.fontRuler ? sizeRuler(w, size) : ''}<div class="fcs">${session.fontComparison.l
    .map((k, n) => {
      const a = fontFamily(k[0]),
        b = fontFamily(k[1], 1),
        Z = [fitSize(0, k[2]), fitSize(1, k[3])],
        us = k[0] == now[0] && k[1] == now[1] && Z[0] == now[2] && Z[1] == now[3],
        U = isUppercaseFont(k[1]),
        z = (b == 'Caveat' ? 1.3 : 1) * (U ? 0.82 : 1) * (Z[1] / Z[0]),
        l = x =>
          `<span style="font-family:${b},Manrope,sans-serif;font-size:${z}em;text-transform:${U ? 'uppercase' : 'none'}">${x}</span>`;
      return `<div class="fcd ${n == session.fontComparison.on ? 'on' : ''}" style="--t:calc(${Z[0] / NORMAL_SIZE}*var(--u));font-family:${a},Manrope,sans-serif;text-transform:${isUppercaseFont(k[0]) ? 'uppercase' : 'none'}"><button data-a="fna|${n}" aria-pressed="${n == session.fontComparison.on}"><em class="raw">${fontName(k[0])} + ${fontName(k[1], 1)}</em><strong>Aujourd’hui</strong><em>${longDate(t)}</em><i><span class="bx t on">✓</span>${l('Relancer le devis')}<u>P02</u></i><i><span class="bx t"></span>${l('Appeler l’école')}<u>14:30</u></i><p class="raw">${language == 'en' ? 'Where does this go? Check again in W53, before 8 January 2027: €1,250.' : 'Où ranger ça ? À revoir en S53, avant le 8 janvier 2027 : 1 250 €.'}</p></button>${renderPill(us ? '✓ Utilisé' : 'Utiliser', 'fnu|' + n, us)}</div>`;
    })
    .join('')}</div><div class="ftl">${fontList(session.fontTarget)
    .map(
      ([k, n]) =>
        `<button class="raw ${fontKey(session.fontComparison.l[session.fontComparison.on][session.fontTarget]) == k ? 'on' : ''}" data-a="fnc|${k}" style="font-family:${fontFamily(k, session.fontTarget)},Manrope,sans-serif">${n}</button>`,
    )
    .join(
      '',
    )}</div>${session.fontTarget ? '<div class="empty">Pour les tâches tapées, et celles passées en texte avec Aa. Ton écriture au stylet ne change pas.</div>' : ''}`;
};
