import { toIso } from '../lib/dates.js';
import { escapeHtml } from '../lib/text.js';
import { notebookName } from '../notebooks/names.js';
import { native } from '../platform/env.js';
import { shortDay } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { goTo, renderPill } from '../ui/components.js';

// Sync: everything happens on the Android side, the page only shows the state. The QR code is drawn here.
export const syncStatus = () => {
  try {
    return native?.sync && JSON.parse(native.sync() || 'null');
  } catch {
    return null;
  }
};
export const syncLabel = () => {
  const a = syncStatus().at;
  if (!a) return 'Activée';
  const d = new Date(a),
    t = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return `À jour, ${toIso(d) == state.today ? '' : shortDay(toIso(d)) + ' '}${t}`;
};
export const updateStatus = () => {
  try {
    return native?.maj && JSON.parse(native.maj() || 'null');
  } catch {
    return null;
  }
};
export const renderUpdatePopup = () => {
  const m = updateStatus(),
    b = t => `<div class="empty">${t}</div>`,
    mo = (m.size / 1048576).toFixed(0),
    p = (t, x) => b(`<b>${t}</b>`) + (x ? b(x) : '');
  return (
    `<h3>Mises à jour <span><i class="des">installée</i> <span>${escapeHtml(m.v)}</span></span></h3>` +
    (!m.on
      ? b('Active d’abord la synchro : les mises à jour passent par le même serveur.')
      : (m.name
          ? `<div class="lab"><b>Version ${escapeHtml(m.name)}</b></div><ul class="nts2">${m.notes.map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>`
          : '') +
        (m.st == 'ask'
          ? p('Recherche…')
          : m.st == 'down'
            ? p(`Téléchargement, ${m.pct} %`)
            : m.st == 'wait'
              ? p(
                  'À confirmer dans la fenêtre d’Android.',
                  'Minnis se ferme pendant l’installation : rouvre-la ensuite. Tes notes restent.',
                )
              : m.st == 'allow'
                ? p(
                    'Autorise Minnis à installer ses mises à jour, puis reviens ici.',
                    'Android ne le demande qu’une fois.',
                  )
                : m.st == 'err'
                  ? p(escapeHtml(m.err))
                  : m.name
                    ? b(`${mo} Mo. Une copie de tes notes est faite juste avant.`)
                    : m.st == 'none'
                      ? p('Minnis est à jour.')
                      : '')) +
    (m.src == 'github'
      ? `<div class="ln"><b>Vérifier</b><div class="ps">${renderPill('Quand je le demande', 'majdo|manual', !m.auto)}${renderPill('Une fois par jour', 'majdo|daily', !!m.auto)}</div></div>` +
        b('Minnis demande seulement à GitHub s’il existe une version plus récente. Tes notes ne partent pas.')
      : '') +
    `<div class="ps">${renderPill('Toutes les nouveautés ›', goTo('news', ''))}</div><div class="go">${renderPill('Fermer', 'popx')}${!m.on || ['ask', 'down'].includes(m.st) ? '' : m.name ? renderPill(m.st == 'err' ? 'Réessayer' : m.st == 'allow' || m.st == 'wait' ? 'Continuer' : 'Mettre à jour', 'majdo|go', 1) : renderPill('Vérifier', 'majdo|check', 1)}</div>`
  );
};
export let qrCache = ['', ''];
export const renderQr = c => {
  if (qrCache[0] != c) {
    const l = native.syncQr().split('/');
    qrCache = [
      c,
      `<svg class="qr" viewBox="-4 -4 ${l.length + 8} ${l.length + 8}" shape-rendering="crispEdges" role="img" aria-label="QR code de liaison"><rect x="-4" y="-4" width="${l.length + 8}" height="${l.length + 8}" fill="#fff"/><path d="${l.map((r, y) => [...r].map((v, x) => (v == '1' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')}"/></svg>`,
    ];
  }
  return qrCache[1];
};
export const renderSyncPopup = () => {
  const s = syncStatus(),
    q = session.popup.q,
    off = s.off || [],
    B = state.books.filter(b => !b.arch || !off.includes(b.id));
  if (!s.on)
    return `<h3>Synchro</h3><div class="empty">Retrouve tes carnets sur ton téléphone et ton ordinateur, pour les lire, cocher et ajouter des tâches.<br>Ils partent chiffrés vers <span class="raw">${s.host}</span> : seuls les appareils que tu relies peuvent les lire.</div>${s.owed ? '<div class="empty"><b>Pas encore effacé du serveur : Minnis réessaie dès qu’il y a du réseau.</b></div>' : s.err ? `<div class="empty"><b>${s.err}</b></div>` : ''}<div class="go">${renderPill('Fermer', 'popx')}${renderPill(s.busy ? 'Activation…' : 'Activer', 'sydo|start', 1)}</div>`;
  if (q)
    return `<h3>${q == 'stop' ? 'Arrêter la synchro ?' : 'Changer le code ?'}</h3><div class="empty">${q == 'stop' ? 'Tout est effacé du serveur, dès qu’il y a du réseau. Rien ne change sur la tablette.' : 'Tous les appareils reliés perdent l’accès. Il faudra les relier avec le nouveau code.'}</div><div class="go">${renderPill('Annuler', 'syq|')}${renderPill(q == 'stop' ? 'Arrêter' : 'Changer', 'sydo|' + q, 1)}</div>`;
  return `<h3>Synchro <span>${s.busy ? 'Envoi en cours…' : syncLabel()}</span></h3><div class="syn">${renderQr(s.code)}<div><b>Téléphone</b><p>Scanne ce code avec l’appareil photo.</p><b>Ordinateur</b><p>Ouvre l’adresse et recopie le code.</p><p class="raw">${s.host}</p><p class="raw cod">${s.code.match(/.{1,5}/g).join('-')}</p></div></div>${s.err ? `<div class="empty"><b>${s.err}</b></div>` : ''}
 <div class="lab">Carnets envoyés</div><div class="ps">${B.map(b => renderPill((off.includes(b.id) ? '' : '✓ ') + notebookName(b, 11), 'syb|' + b.id, !off.includes(b.id))).join('')}</div>${s.live == null ? '' : `<div class="lab">Rythme</div><div class="ps">${renderPill('En direct', 'syl|1', s.live)}${renderPill('Économe', 'syl|0', !s.live)}</div><div class="empty" style="margin-top:calc(4*var(--u))">${s.live ? 'Quelques secondes, tant que Minnis est à l’écran.' : 'Une à deux minutes, pour ménager la batterie.'}</div>`}<div class="ps" style="margin-top:calc(12*var(--u))">${renderPill('Envoyer maintenant', 'sydo|now')}${renderPill('Changer le code', 'syq|renew')}${renderPill('Arrêter', 'syq|stop')}</div><div class="go">${renderPill('Fermer', 'popx')}</div>`;
};
