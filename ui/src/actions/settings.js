import { actions } from './registry.js';
import { applyFonts } from '../ink/strokes.js';
import { native, remote } from '../platform/env.js';
import { followLanguage } from '../reading/language.js';
import { fitSize, fontKey, isUppercaseFont } from '../settings/fonts.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';

export const settingsActions = {
  cfg(k, v) {
    state[k] = k == 'rh' || k == 'pw' ? +v : v;
    if (k == 'lang') followLanguage();
  },
  lang() {
    session.popup = { t: 'lang' };
  },
  sec() {
    session.popup = { t: 'sec' };
  },
  rdlang() {
    followLanguage(true);
    session.popup = null;
  },
  fnt(k) {
    if (remote) remote.chosenFont(session.fontTarget, k);
    else if (session.fontTarget) state.fw = k;
    else state.fn = k;
    applyFonts();
  },
  fnw(v) {
    session.fontTarget = +v;
  },
  fnu(n) {
    const w = session.fontTarget,
      c = session.fontComparison.l[n];
    for (session.fontTarget of [0, 1]) {
      const z = fitSize(session.fontTarget, c[2 + session.fontTarget]);
      if (remote) remote.chosenSize(session.fontTarget, z);
      else state[session.fontTarget ? 'zw' : 'zf'] = z;
      actions.fnt(c[session.fontTarget]);
    }
    session.fontTarget = w;
  },
  fna(n) {
    session.fontComparison.on = +n;
  },
  fnc(k) {
    const c = session.fontComparison.l[session.fontComparison.on];
    c[session.fontTarget] = k + (isUppercaseFont(c[session.fontTarget]) ? '+' : '');
  },
  fnm() {
    const c = session.fontComparison.l[session.fontComparison.on];
    c[session.fontTarget] = isUppercaseFont(c[session.fontTarget])
      ? fontKey(c[session.fontTarget])
      : c[session.fontTarget] + '+';
  },
  // Size in points, for the chosen column
  fnz(z) {
    session.fontComparison.l[session.fontComparison.on][2 + session.fontTarget] = fitSize(
      session.fontTarget,
      z,
    );
  },
  fnr() {
    session.fontRuler = !session.fontRuler;
  },
  nfast(v) {
    native.setFast(!!v);
  },
  nclean() {
    native.refresh();
  },
  nsave() {
    session.dataNotice = 'Sauvegarde…';
    native.backup();
  },
  nrest() {
    native.restore();
  },
  clearData() {
    if (native && state.view[0] == 'cfg') session.popup = { t: 'clearData' };
  },
  clearDataOk() {
    if (!native || state.view[0] != 'cfg' || session.popup?.t != 'clearData') return;
    session.popup = null;
    if (!native.clearLocalData()) {
      session.dataNotice = 'Android a refusé l’effacement des données.';
      return;
    }
    // The process may live briefly after Android accepts the request.
    clearTimeout(session.flushTimer);
    session.drafts = {};
    session.history = [];
    session.clearing = true;
  },
};
