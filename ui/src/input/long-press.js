import { strokePath } from '../ink/strokes.js';
import { flushDrafts } from './drafts.js';
import { native, remote, root } from '../platform/env.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { render } from '../ui/refresh.js';

// Appui long de 2 s n’importe où sur une ligne : tout passe en − (supprimer, déplacer). Encore 2 s, « Terminé » ou changer de page pour en sortir.
export let holdTimers = [];
export const cancelHold = () => {
  holdTimers.forEach(clearTimeout);
  holdTimers = [];
  session.holdOrigin = null;
  root.querySelector('.row .h')?.classList.remove('h');
  root.querySelector('.wait')?.remove();
};
export function listenForLongPress() {
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) document.documentElement.classList.remove('full');
  });
  document.addEventListener(
    'pointerdown',
    e => {
      if (remote) return;
      cancelHold();
      session.holdFired = false;
      if (e.pointerType == 'pen') session.lastPenAt = Date.now();
      const w = e.target.closest?.('#dev .col .row'),
        t = w?.querySelector(':scope>button:first-child');
      if (!t || e.button > 0 || (currentNotebook().arch && state.view[0] != 'home')) return;
      // La paume posée pendant qu’on écrit ne compte pas, sauf pile sur la case
      if (e.pointerType == 'touch' && Date.now() - session.lastPenAt < 5000 && !t.contains(e.target)) return;
      session.holdOrigin = {
        x: e.clientX,
        y: e.clientY,
        id: e.pointerId,
        max: e.target.closest('svg.zone') ? 12 : 16,
      };
      holdTimers = [
        setTimeout(() => {
          if (session.stroke?.q) {
            session.stroke.q = false;
            session.stroke.n?.setAttribute('d', strokePath(session.stroke.p));
            native.cancel();
          }
          t.classList.add('h');
          root
            .querySelector('.pg')
            .insertAdjacentHTML(
              'beforeend',
              `<div class="wait"><b>Reste appuyé pour ${session.moveMode ? 'terminer' : 'supprimer ou déplacer'}…</b></div>`,
            );
        }, 500),
        setTimeout(() => {
          session.holdFired = true;
          cancelHold();
          if (session.stroke && !session.stroke.k) {
            session.stroke.n?.remove();
            session.stroke = null;
          }
          flushDrafts();
          session.moveMode = !session.moveMode;
          session.moveCount = 0;
          session.moveMessage = session.message = '';
          session.movePicks.clear();
          render();
        }, 2000),
      ];
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    e => {
      if (e.pointerType == 'pen' && e.pressure) session.lastPenAt = Date.now();
      if (
        session.holdOrigin &&
        e.pointerId == session.holdOrigin.id &&
        Math.hypot(e.clientX - session.holdOrigin.x, e.clientY - session.holdOrigin.y) >
          session.holdOrigin.max
      )
        cancelHold();
    },
    true,
  );
  for (const x of ['pointerup', 'pointercancel'])
    document.addEventListener(
      x,
      () => {
        cancelHold();
        setTimeout(() => (session.holdFired = false), 40);
      },
      true,
    );
  document.addEventListener('contextmenu', e => {
    if (e.target.closest?.('#dev .row,#dev svg')) e.preventDefault();
  });
}
