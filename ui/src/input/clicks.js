import { actions } from '../actions/registry.js';
import { flushDrafts } from './drafts.js';
import { remote, root } from '../platform/env.js';
import { renderHits } from '../reading/search.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import { render } from '../ui/refresh.js';

export function listenForClicks() {
  document.addEventListener('click', e => {
    // A second pointer must not replace the writing surface while the pen still owns it.
    if (session.stroke || session.clearing) return;
    if (session.holdFired) {
      session.holdFired = false;
      return;
    }
    const t = e.target.closest('[data-a]');
    if (!t) return;
    session.eraseNotice = null;
    const [f, ...r] = t.dataset.a.split('|');
    if (remote && !remote.mayRun(f, r, session.popup)) return;
    // A switch saves nothing: only "Keep" does
    if (f == 'ulto') {
      actions.ulto(...r);
      return;
    }
    if (f == 'line' && !currentNotebook().arch && Object.keys(session.drafts).length) {
      flushDrafts();
      render();
      return;
    }
    if (
      (currentNotebook().arch && f == 'rm' && r[1] == state.book) ||
      (currentNotebook().arch &&
        [
          'mvto',
          'pkok',
          'pkpri',
          'pkdel',
          'erz',
          'ord',
          'chk',
          'plan',
          'set',
          'kind',
          'kset',
          'rew',
          'rewok',
          'unplan',
          'unall',
          'del',
          'bulk',
          'del1',
          'mv',
          'arch',
          'unarch',
          'line',
          'addp',
          'delp',
          'hopen',
          'hdel',
          'hdelok',
          'hmerge',
          'harch',
          'keepall',
          'trigo',
          'pickt',
          'make',
          'mtime',
          'dpick',
          'rep',
          'rset',
          'hck',
          'hday',
          'hdays',
          'hto',
          'hbdel',
          'hbmv',
          'hbdm',
          'hpz',
        ].includes(f)) ||
      (currentNotebook().arch && f == 'name' && /^(\+[PB]|[PBW])/.test(r[0]))
    ) {
      session.message = 'Carnet archivé : rouvre-le pour le modifier';
      render();
      return;
    }
    session.message = '';
    if (f != 'go' && f != 'undo' && f != 'next') flushDrafts();
    actions[f](...r);
    if (session.clearing) return root.replaceChildren();
    render();
  });
  root.addEventListener('keydown', e => {
    if (e.target.id == 'tx' && e.key == 'Enter' && session.popup) {
      actions.txs();
      render();
    }
  });
  root.addEventListener('input', e => {
    if (e.target.id == 'calendarTitle' && session.popup?.t == 'calendarTitle') {
      session.popup.pending = false;
      session.popup.v = e.target.value;
      root.querySelector('[data-a="calendarSend"]').disabled = !e.target.value.trim();
      root.querySelector('#titleReading')?.remove();
    }
    if (e.target.id == 'tx' && session.popup) session.popup.v = e.target.value;
    if (e.target.id == 'q') {
      session.query = e.target.value;
      document.getElementById('hits').innerHTML = renderHits();
    }
  });
}
