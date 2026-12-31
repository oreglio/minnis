import { inkOf, renderInk, renderStroke } from '../../ink/strokes.js';
import { escapeHtml } from '../../lib/text.js';
import { native } from '../../platform/env.js';
import { findReadable } from '../../reading/readable.js';
import { canReadTitle } from '../../reading/title.js';
import { readingLine } from './reading.js';
import { session } from '../../state/session.js';
import { state } from '../../state/store.js';
import { openPlaceTasks, sortTasks } from '../../tasks/queries.js';
import { repeatLabel } from '../../tasks/schedule.js';
import { KIND_HELP, KIND_NAMES, renderPill } from '../components.js';

export const kindPopup = () => {
  const i = state.items.find(x => x.id == session.popup.id);
  return `<h3>C’est quoi ?</h3>${Object.keys(KIND_NAMES)
    .map(
      k =>
        `<button class="kb ${i.k == k ? 'on' : ''}" data-a="kset|${i.id}|${k}" aria-pressed="${i.k == k}"><b>${KIND_NAMES[k]}</b>${KIND_HELP[k]}</button>`,
    )
    .join('')}<div class="go">${renderPill('Fermer', 'popx')}</div>`;
};

export const rewritePopup = () => {
  return `<h3>Réécrire <span>Complète, gomme avec le bouton du stylet, ou efface tout</span></h3><svg class="zone" data-name="1" viewBox="0 0 ${session.popup.b[0]} ${session.popup.b[1]}" role="img" aria-label="Réécrire la ligne" style="margin-top:calc(6*var(--u))"><rect x=".5" y=".5" width="${session.popup.b[0] - 1}" height="${session.popup.b[1] - 1}" rx="4" fill="#fff" stroke="#9a9a9a"/>${session.popup.e.map(renderStroke).join('')}</svg>${readingLine()}<div class="go">${canReadTitle() ? renderPill('Aa', 'nameaa', session.popup.asText) : ''}${renderPill('Annuler', 'popx')}${renderPill('Effacer tout', 'nameclr')}${renderPill('Enregistrer', 'rewok', 1)}</div>`;
};

export const repeatPopup = () => {
  const m = session.popup.id[0] == 'm' && state.meets.find(x => x.id == session.popup.id),
    i = m || state.items.find(x => x.id == session.popup.id),
    d = (m ? m.rep?.a || m.d : i.due) || state.today;
  return `<h3>${m ? 'Répéter cette réunion ?' : 'Répéter cette tâche ?'}</h3><div class="empty">${m ? 'La suivante apparaît une fois la date passée.' : 'La suivante apparaît quand tu coches celle-ci.'}</div><div class="go" style="flex-direction:column">${[
    'd',
    'wd',
    'w',
    'w2',
    'm',
  ]
    .map(k =>
      renderPill(
        repeatLabel({
          k,
          a: d,
        }),
        `rset|${i.id}|${k}`,
        i.rep?.k == k,
      ),
    )
    .join(
      '',
    )}${renderPill('Ne pas répéter', 'rset|' + i.id + '|', !i.rep)}${renderPill('Fermer', 'popx')}</div>`;
};

export const taskPickerPopup = () => {
  // Its own notes: nothing to attach
  const l = sortTasks(openPlaceTasks().filter(i => !i.done && 'i' + i.id != session.lassoDraft.src.z)).sort(
      (a, b) => (b.place == session.lassoDraft.place) - (a.place == session.lassoDraft.place),
    ),
    n = 9,
    pg = Math.ceil(l.length / n);
  return `<h3>Rattacher à quelle tâche ?<span>${pg > 1 ? `${session.popup.n + 1} / ${pg}` : ''}</span></h3>${l
    .slice(session.popup.n * n, session.popup.n * n + n)
    .map(
      i =>
        `<button class="row" style="width:100%;grid-template-columns:minmax(0,1fr) auto" data-a="attach|${i.id}"><span class="ik">${renderInk(i)}</span><span class="mt">${i.place ? `<span class="tag">${i.place}</span>` : ''}</span></button>`,
    )
    .join(
      '',
    )}<div class="go">${renderPill('Annuler', 'popx')}${pg > 1 ? renderPill('Suite ›', 'taskn|' + ((session.popup.n + 1) % pg)) : ''}</div>`;
};

export const editTextPopup = () => {
  return `<h3>Corriger le texte</h3><label class="fld"><input id="tx" type="text" maxlength="300" value="${escapeHtml(session.popup.v)}" autocomplete="off" aria-label="Texte de la tâche"></label><div class="orig"><span>${renderInk(
    {
      e: inkOf(findReadable(session.popup.id) || {}),
    },
    18,
  )}</span></div><div class="go">${renderPill('Annuler', 'popx')}${renderPill('Enregistrer', 'txs', 1)}</div>`;
};

export const showAsTextPopup = () => {
  const r = native?.reader();
  return `<h3>Afficher en texte</h3><div class="empty">${!native ? 'La lecture de l’écriture se fait dans l’app, sur la tablette.' : session.popup.none ? 'Minnis n’a rien pu lire ici. L’écriture reste telle quelle.' : session.readingError ? escapeHtml(session.readingError) : r == 'missing' ? 'Pour lire ton écriture, la tablette doit télécharger la lecture une seule fois, environ 20 Mo. Tes notes restent ici.' : 'La lecture se prépare. Réessaie dans un instant.'}</div><div class="go">${renderPill('Fermer', 'popx')}${r == 'missing' ? renderPill('Télécharger', 'txd', 1) : ''}</div>`;
};
