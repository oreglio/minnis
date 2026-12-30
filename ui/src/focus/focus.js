import { remote, root } from '../platform/env.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';

export const focusItems = () =>
  state.fo?.d == state.today && state.fo.b == state.book
    ? [...state.items.filter(i => !i.done), ...state.meets].filter(i => state.fo.l.includes(String(i.id)))
    : [];
export const canFocus = () =>
  !remote && (state.view[0] == 'day' || state.view[0] == 'list') && state.view[1] == state.today;
export const setFocus = l => {
  state.fo = l.length
    ? {
        d: state.today,
        b: state.book,
        l: [...new Set(l)],
      }
    : null;
};
// Ultrafocus : la liste choisie, seule à l’écran ; ses fiches s’ouvrent sans quitter le mode
export const isInUltrafocus = () => {
  if (state.view[0] == 'ult') return true;
  if (!['item', 'meet', 'note'].includes(state.view[0])) return false;
  for (let k = state.back.length - 1; k >= 0; k--) {
    const v = state.back[k][0];
    if (v == 'ult') return true;
    if (!['item', 'meet', 'note'].includes(v)) return false;
  }
  return false;
};
export const ultrafocusItems = () =>
  state.fo?.d == state.today && state.fo.b == state.book
    ? state.fo.l
        .map(id => state.items.find(i => i.id == id) || state.meets.find(m => m.id == id))
        .filter(Boolean)
    : [];
// L’ordre affiché : la tâche en cours, puis ce qui reste. Les faites passent devant, leur numéro ne bouge plus
export const ultrafocusOrder = () => {
  const l = ultrafocusItems(),
    u = l.filter(i => !i.done),
    c = u.find(i => i.k);
  return c ? [c, ...u.filter(i => i != c)] : u;
};
export const setUltrafocusOrder = u => {
  state.fo.l = [...ultrafocusItems().filter(i => i.done), ...u].map(i => String(i.id));
};
export const paintFocus = () => {
  if (!canFocus() || session.moveMode) session.choosingFocus = false;
  if (!canFocus()) return;
  const n = focusItems().length;
  if (!n && !session.choosingFocus && !session.moveMode) state.fo = null;
  const rows = [...root.querySelectorAll('.col .row:not(.new)')]
    .map(w => [w, w.querySelector('.ik')?.dataset.a?.match(/^go\|(?:item|meet)\|(\w+)$/)?.[1]])
    .filter(x => x[1]);
  if (n) root.querySelector('.pg').classList.add('fcon');
  for (const [w, id] of rows) {
    if (n && state.fo.l.includes(id)) w.classList.add('fin');
    if (session.choosingFocus) {
      w.dataset.fo = id;
      /* choisir n’est pas cocher : la ligne gardée a un rond plein, les autres leur case */ const x =
        w.querySelector('.bx');
      if (x) {
        const on = n && state.fo.l.includes(id);
        if (on) {
          x.className = 'bx fpk in';
          x.textContent = '';
        }
        x.parentNode.setAttribute('aria-label', on ? 'Retirer du Focus' : 'Garder en vue');
      }
      for (const b of w.querySelectorAll('[data-a]')) b.dataset.a = 'fot|' + id;
    }
  }
  if (session.choosingFocus)
    root
      .querySelector('.pg')
      .insertAdjacentHTML(
        'beforeend',
        `<div class="mb"><b>${n ? `${n} en vue` : 'Touche ce que tu veux garder en vue'}</b>${n ? '<button class="p" data-a="fox">Tout réafficher</button><button class="p" data-a="ulgo">Ultrafocus ›</button>' : ''}<button class="p on end" data-a="foe">Terminé</button></div>`,
      );
  else if (rows.length)
    root
      .querySelector('.ed')
      ?.insertAdjacentHTML(
        'beforebegin',
        `<button data-a="foc" class="p fob ${n ? 'on' : ''}">Focus</button>`,
      );
  if (n && !session.choosingFocus && !session.moveMode)
    root
      .querySelector('.sub')
      ?.insertAdjacentHTML('beforeend', '<button class="ulb" data-a="ulgo"><b>Ultrafocus ›</b></button>');
};
// Les interrupteurs changent sans redessiner : ce qui est écrit dans la barre reste à l’écran, pas encore gardé
export const isQuickNoteOn = k => session.quickNoteTo == 'focus' || session.quickNoteTo == k;
export const paintQuickNote = () => {
  for (const b of root.querySelectorAll('.ulto'))
    b.setAttribute('aria-pressed', isQuickNoteOn(b.dataset.a.split('|')[1]));
};
