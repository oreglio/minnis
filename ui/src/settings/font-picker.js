import { language } from '../i18n/language.js';
import { currentFont, fontFamily, fontKey, fontList, fontName, isUppercaseFont } from './fonts.js';
import { longDate } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { renderPill } from '../ui/components.js';

export const renderFontPicker = () => {
  const now = [currentFont(), currentFont(1)],
    t = state.today;
  /* chaque colonne est un duo app + tâches : on voit ce qu’on aura */ session.fontComparison ??= {
    l: [
      [...now],
      [(fontKey(now[0]) == 'outfit' ? '' : 'outfit') + (isUppercaseFont(now[0]) ? '+' : ''), now[1]],
    ],
    on: 1,
  };
  return `<div class="ps" role="group" style="margin-top:calc(6*var(--u))">${renderPill('L’app', 'fnw|0', !session.fontTarget)}${renderPill('Les tâches', 'fnw|1', session.fontTarget)}${renderPill('Majuscules', 'fnm', isUppercaseFont(session.fontComparison.l[session.fontComparison.on][session.fontTarget]), 'end')}</div><div class="fcs">${session.fontComparison.l
    .map((k, n) => {
      const a = fontFamily(k[0]),
        b = fontFamily(k[1], 1),
        us = k[0] == now[0] && k[1] == now[1],
        U = isUppercaseFont(k[1]),
        z = (b == 'Caveat' ? 1.3 : 1) * (U ? 0.82 : 1),
        l = x =>
          `<span style="font-family:${b},Manrope,sans-serif;font-size:${z}em;text-transform:${U ? 'uppercase' : 'none'}">${x}</span>`;
      return `<div class="fcd ${n == session.fontComparison.on ? 'on' : ''}" style="font-family:${a},Manrope,sans-serif;text-transform:${isUppercaseFont(k[0]) ? 'uppercase' : 'none'}"><button data-a="fna|${n}" aria-pressed="${n == session.fontComparison.on}"><em class="raw">${fontName(k[0])} + ${fontName(k[1], 1)}</em><strong>Aujourd’hui</strong><em>${longDate(t)}</em><i><span class="bx t on">✓</span>${l('Relancer le devis')}<u>P02</u></i><i><span class="bx t"></span>${l('Appeler l’école')}<u>14:30</u></i><p class="raw">${language == 'en' ? 'Where does this go? Check again in W53, before 8 January 2027: €1,250.' : 'Où ranger ça ? À revoir en S53, avant le 8 janvier 2027 : 1 250 €.'}</p></button>${renderPill(us ? '✓ Utilisé' : 'Utiliser', 'fnu|' + n, us)}</div>`;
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
