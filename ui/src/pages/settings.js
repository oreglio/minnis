import { language } from '../i18n/language.js';
import { renderZone } from '../ink/zones.js';
import { escapeHtml } from '../lib/text.js';
import { newsPages } from '../news/pages.js';
import { native, remote } from '../platform/env.js';
import { renderNotebookDates } from '../settings/calendar.js';
import { renderFontPicker } from '../settings/font-picker.js';
import { currentFont, fontName } from '../settings/fonts.js';
import { shortDay } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { syncLabel, syncStatus, updateStatus } from '../sync/status.js';
import { goTo, renderHeader, renderPill } from '../ui/components.js';

export const settingsPages = {
  pol() {
    return (
      renderHeader(
        'RÉGLAGES',
        'Police',
        'Touche une colonne, puis choisis ses deux polices',
        renderPill('‹ Réglages', goTo('cfg', '')),
      ) + renderFontPicker()
    );
  },
  // news|<page>
  news(a) {
    const lang = language == 'en' ? 'en' : 'fr',
      pages = newsPages(lang),
      p = Math.min(Math.max(+a || 0, 0), pages.length - 1);
    return (
      renderHeader('RÉGLAGES', 'Nouveautés', '', renderPill('‹ Réglages', goTo('cfg', ''))) +
      `<div class="nws raw">${pages[p]
        .map(x => `<b>${x.v}</b><ul>${x[lang].map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`)
        .join('')}</div><div class="ps">${p ? renderPill('‹ Plus récentes', goTo('news', p - 1)) : ''}${
        p < pages.length - 1 ? renderPill('Plus anciennes ›', goTo('news', p + 1), 0, 'end') : ''
      }</div>`
    );
  },
  cfg() {
    if (remote) return renderHeader('MINNIS', 'Réglages', '') + remote.renderSettings();
    const o = (k, l) => l.map(([v, t]) => renderPill(t, `cfg|${k}|${v}`, (state[k] || 'fr') == v)).join(''),
      L = (t, h) => `<div class="ln"><b>${t}</b><div class="ps">${h}</div></div>`,
      G = (t, x, h) => `<section class="grp"><h3>${t} <span>${x}</span></h3>${h}</section>`,
      f = native?.fast(),
      b = native?.lastBackup(),
      na = Object.values(state.ag || {}).filter(Boolean).length;
    return (
      renderHeader('MINNIS', 'Réglages', '') +
      G(
        'Écriture',
        '',
        L(
          'Fond',
          o('bg', [
            ['lined', 'Ligné'],
            ['dots', 'Pointillé'],
            ['grid', 'Quadrillé'],
            ['blank', 'Blanc'],
          ]),
        ) +
          L(
            'Lignes',
            o('rh', [
              [22, 'Standard'],
              [28, 'Aéré'],
            ]),
          ) +
          L(
            'Trait',
            o('pw', [
              [0.9, 'Fin'],
              [1.25, 'Moyen'],
              [1.8, 'Épais'],
            ]),
          ) +
          (native
            ? L(
                'Encre',
                renderPill('Encre rapide', 'nfast|1', f) +
                  renderPill('Encre standard', 'nfast|', !f) +
                  renderPill('Nettoyer l’écran', 'nclean', 0, 'end'),
              )
            : '') +
          L('Essai', renderZone('cfg', native ? 30 : 80)),
      ) +
      G(
        'Affichage',
        '',
        L(
          'Langue',
          o('lang', [
            ['fr', 'Français'],
            ['en', 'English'],
          ]) +
            renderPill(
              (state.hbv
                ? state.hbt
                  ? 'Habitudes : onglet en bas'
                  : 'Habitudes : dans Tâches'
                : 'Habitudes : masquées') + ' ▾',
              'hbp0',
              state.hbv,
              'end',
            ),
        ) +
          L(
            'Barre',
            o('side', [
              ['L', 'À gauche'],
              ['R', 'À droite'],
            ]) +
              renderPill(
                '<span>Police :</span>&nbsp;<span class="raw">' + fontName(currentFont()) + '</span>&nbsp;›',
                goTo('pol', ''),
              ) +
              renderPill(
                state.wn == 'jan1' ? 'Semaine 1 : 1er janvier' : 'Semaine 1 : ISO',
                'cfg|wn|' + (state.wn == 'jan1' ? '' : 'jan1'),
                0,
                'end',
              ),
          ),
      ) +
      renderNotebookDates(
        L,
        G,
        native
          ? L(
              'Agenda Android',
              renderPill(
                (na ? na + (na > 1 ? ' agendas reliés' : ' agenda relié') : 'Relier un agenda') + ' ▾',
                'ag',
              ),
            )
          : '',
      ) +
      (native
        ? G(
            'Mes données',
            b ? 'dernière copie ' + shortDay(b) : 'pas encore de copie',
            L('Copie', renderPill('Sauvegarder', 'nsave') + renderPill('Restaurer une sauvegarde', 'nrest')) +
              (syncStatus()
                ? L(
                    'Synchro',
                    renderPill(
                      (!syncStatus().on
                        ? 'Téléphone et ordinateur'
                        : syncStatus().busy
                          ? 'Envoi en cours…'
                          : syncStatus().err
                            ? 'En attente'
                            : syncLabel()) + ' ▾',
                      'syp',
                    ),
                  )
                : '') +
              L(
                'Erreur',
                renderPill('Annuler la dernière action', 'undo') +
                  (updateStatus()
                    ? renderPill(
                        (updateStatus().st == 'down'
                          ? 'Téléchargement…'
                          : updateStatus().name
                            ? 'Version ' + escapeHtml(updateStatus().name) + ' disponible'
                            : 'Mises à jour') + ' ▾',
                        'majp',
                        !!updateStatus().name,
                        'end',
                      )
                    : ''),
              ) +
              L('Réinitialiser', renderPill('Effacer toutes les données', 'clearData')) +
              `<div class="empty">${session.dataNotice ? escapeHtml(session.dataNotice) : 'Une copie est faite chaque jour dans Téléchargements/Minnis.'}</div><small>${escapeHtml(native.status())}</small>`,
          )
        : G(
            'Démo',
            '',
            L(
              'Essais',
              renderPill('Passer au lendemain', 'next') +
                renderPill('Annuler', 'undo') +
                renderPill('Plein écran, entrer ou sortir', 'full'),
            ),
          ))
    );
  },
};
