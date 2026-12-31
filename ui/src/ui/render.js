import { knownLanguage } from '../i18n/languages.js';
import { canFocus, isInUltrafocus, paintFocus, ultrafocusItems } from '../focus/focus.js';
import { hasHabitTab } from '../habits/habits.js';
import { isTranslated, setLanguage, translateTree, translationObserver } from '../i18n/language.js';
import { applyFonts } from '../ink/strokes.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { createNextMeetings } from '../meetings/meetings.js';
import { activePlaces, notebookWeeks, showsProjects } from '../notebooks/places.js';
import { pages } from '../pages/index.js';
import { reportZones } from '../platform/android.js';
import { native, remote, root } from '../platform/env.js';
import { shortDay, shortDayAndMonth, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, save, state } from '../state/store.js';
import { orderKey } from '../tasks/queries.js';
import { rowIdentity } from '../tasks/rows.js';
import { goTo, renderLassoSheet, renderMonthPanel, renderPill, renderTools } from './components.js';
import { renderPopup } from './popup.js';

const monthScroll = (pane, position) => {
  const track = pane.nextElementSibling;
  if (!track) return;
  const thumb = track.firstElementChild;
  const update = () => {
    thumb.style.height = (100 * pane.clientHeight) / pane.scrollHeight + '%';
    thumb.style.transform = `translateY(${(100 * pane.scrollTop) / pane.clientHeight}%)`;
  };
  pane.scrollTop = position * (pane.scrollHeight - pane.clientHeight);
  update();
  pane.addEventListener('scroll', update);
  let offset;
  const drag = e => {
    if (!track.hasPointerCapture(e.pointerId) || session.stroke) return;
    pane.scrollTop =
      ((e.clientY - track.getBoundingClientRect().top - offset) / track.clientHeight) * pane.scrollHeight;
  };
  track.onpointerdown = e => {
    if (!e.isPrimary || session.stroke) return;
    offset = e.target == thumb ? e.clientY - thumb.getBoundingClientRect().top : thumb.clientHeight / 2;
    track.setPointerCapture(e.pointerId);
    drag(e);
  };
  track.onpointermove = drag;
};

export const renderSafely = () => {
  if (session.clearing) return;
  if (!native && !remote) return paintPage();
  try {
    paintPage();
  } catch (e) {
    console.log('erreur ' + state.view + ' ' + e.stack);
    if (state.view[0] == 'home') {
      // Chosen blocks that cannot be drawn must not keep Minnis closed: back to the usual pages
      if (!state.pg) throw e;
      delete state.pg;
    }
    session.lassoDraft = session.popup = null;
    state.back = [];
    state.view = ['home', ''];
    paintPage();
  }
};
const renderProjectRail = (n, a) =>
  showsProjects()
    ? `<b><button class="rt ${n == 'hub' && a[0] == 'P' ? 'on' : ''}" data-a="hub|P">PROJETS</button></b><div class="rl" id="rp">${activePlaces(
        'P',
      )
        .map(k => renderPill(k, goTo('proj', k), a == k))
        .join('')}${renderPill('+', 'name|+P', 0, 'dim')}</div>`
    : '';
// The "List" view no longer exists: an old state or a way back leading to it opens the day
export const paintPage = () => {
  if (state.view[0] == 'list') state.view = ['day', state.view[1]];
  if (remote) applyFonts();
  else createNextMeetings();
  setLanguage(knownLanguage(state.lang));
  if (state.view[0] == 'ult' && (remote || !ultrafocusItems().length)) state.view = ['day', state.today];
  const [n, a] = state.view,
    ws = notebookWeeks();
  if (remote?.isPhone()) {
    remote.renderPhone(
      root,
      isTranslated()
        ? () => {
            translateTree(root);
            translationObserver.takeRecords();
          }
        : null,
    );
    return;
  }
  for (const e of root.querySelectorAll('.rl')) if (e.clientHeight) session.railScroll[e.id] = e.scrollTop;
  // Measure before changing the rail width: reflow can move the scroll anchor.
  const ck = state.book + state.view.join('|');
  const previousMonth = n == 'cal' && ck == session.pageKey && root.querySelector('.month-scroll');
  const position = previousMonth
    ? previousMonth.scrollTop / Math.max(1, previousMonth.scrollHeight - previousMonth.clientHeight)
    : 0;
  root.classList.toggle('month-view', n == 'cal' && !remote);
  root.classList.toggle('month-wide', n == 'cal' && !remote && session.calendarWide);
  const dl0 = session.recenter ? 0 : document.getElementById('dl')?.scrollLeft || 0;
  const wk0 = state.book + mondayOf(state.today);
  if (session.recenter || session.railWeek != wk0) delete session.railScroll.rw;
  session.railWeek = wk0;
  session.recenter = false;
  const act =
    n == 'day' || n == 'list'
      ? mondayOf(a)
      : n == 'week' || n == 'rev'
        ? a
        : n == 'meet'
          ? mondayOf(state.meets.find(m => m.id == a).d)
          : '';
  session.listCount = 0;
  session.listContents = [];
  if (ck != session.pageKey) {
    session.listPages = {};
    session.showAllNow = false;
    session.movePicks.clear();
    session.moveMessage = '';
    if (
      !['home', 'day', 'list', 'week', 'bl', 'proj'].includes(n) ||
      session.pageKey.slice(0, state.book.length) != state.book
    )
      session.moveMode = false;
  }
  const ct = ck == session.pageKey ? root.querySelector('.col')?.scrollTop || 0 : 0;
  session.pageKey = ck;
  // One selection at a time: in Move mode, the one from the Tasks page goes into the mode's own
  if (session.moveMode && session.pickedTasks.size) {
    for (const i of session.pickedTasks) session.movePicks.add(['i', state.book, i].join('|'));
    session.pickedTasks.clear();
  }
  root.innerHTML = `<div class="pg ${state.side}${isInUltrafocus() ? (n == 'ult' ? ' ulx ull' : ' ulx') : ''}" style="--rh:${state.rh};--pw:${state.pw}"><div class="col${state.tool == 'lasso' ? ' lso' : ''}">${pages[n](a)}</div><nav class="rail" aria-label="Navigation"><div class="nb">${renderTools()}</div><b><button class="rt ${n == 'wks' ? 'on' : ''}" data-a="${goTo('wks', '')}">SEMAINES</button></b><div class="rl w" id="rw">${ws.map(m => renderPill(weekLabel(m), goTo('week', m), m == act)).join('')}</div><b><button class="rt ${n == 'hub' && a[0] == 'B' ? 'on' : ''}" data-a="hub|B">BACKLOG</button></b><div class="rl" id="rb">${activePlaces(
    'B',
  )
    .map(k => renderPill(k, goTo('bl', k), a == k))
    .join(
      '',
    )}${renderPill('+', 'name|+B', 0, 'dim')}</div>${renderProjectRail(n, a)}</nav>${session.moveMode ? `<div class="mb"><b>${session.moveMessage || (session.movePicks.size ? `${session.movePicks.size} choisie${session.movePicks.size > 1 ? 's' : ''} : où ${session.movePicks.size > 1 ? 'les' : 'la'} mettre ?` : 'Touche une ligne, puis sa destination. − supprime')}</b>${session.movePicks.size == 1 && orderKey() ? '<button class="p" data-a="ord|-1" aria-label="Monter">↑</button><button class="p" data-a="ord|1" aria-label="Descendre">↓</button>' : ''}${session.movePicks.size ? ([...session.movePicks].some(q => q[0] == 'i') ? '<button class="p" data-a="pkok">Fait</button>' : '') + (session.movePicks.size > 1 && !session.moveCount && canFocus() && [...session.movePicks].every(q => q.split('|')[1] == state.book) ? '<button class="p" data-a="fopk">Focus</button>' : '') + '<button class="p" data-a="pkdel">Supprimer</button>' : ''}${session.moveCount > 0 ? '<button class="p an" data-a="undo">Annuler</button>' : ''}<button class="p on end" data-a="rmend">Terminé</button></div>` : ''}${
    session.moveMode
      ? `<div class="ft dd"><span>${session.movePicks.size ? 'Vers' : 'Voir'}</span><div class="dl" id="dl">${Array.from(
          {
            length: 31,
          },
          (_, i) => addDays(state.today, i),
        )
          .map((d, i) =>
            renderPill(
              i ? (parseDate(d).getDate() == 1 ? shortDayAndMonth(d) : shortDay(d)) : 'Auj.',
              goTo('day', d),
              !session.movePicks.size && n == 'day' && a == d,
            ),
          )
          .join('')}</div>${renderPill('Date ▾', 'dpick|mv', 0, 'dk')}</div>`
      : `<div class="ft"><button data-a="${goTo('home', '')}">Accueil</button><button data-a="${goTo('day', state.today)}">Aujourd’hui</button><button data-a="${goTo('cal', state.today)}">Calendrier</button><button data-a="${goTo('all', '')}">Tâches</button><button data-a="${goTo('notes', '')}">Notes</button>${hasHabitTab() ? `<button data-a="${goTo('hab', '')}">Habitudes</button>` : ''}<button data-a="${goTo('find', '')}">Chercher</button><button class="r" data-a="${goTo('cfg', '')}">Réglages${session.updateAvailable ? '<i class="pt" aria-label="Mise à jour disponible"></i>' : ''}</button></div>`
  }${session.eraseNotice && !session.moveMode ? `<div class="mb"><b>${session.eraseNotice.t}</b>${session.eraseNotice.z ? '<button class="p" data-a="erz">Gommer</button>' : ''}${session.eraseNotice.v ? `<button class="p" data-a="${session.eraseNotice.v}">Voir ›</button>` : ''}${session.eraseNotice.u ? '<button class="p an" data-a="undo">Annuler</button>' : ''}<button class="p on end" data-a="popx">OK</button></div>` : ''}${session.lassoDraft ? renderLassoSheet() : ''}${session.popup ? renderPopup() : ''}</div>`;
  if (!session.moveMode) {
    session.movePicks.clear();
    session.moveMessage = '';
    if (
      root.querySelector('.col .row>button:first-child') &&
      !['hab', 'mine'].includes(state.view[0]) &&
      (!currentNotebook().arch || state.view[0] == 'home')
    ) {
      const t =
        root.querySelector('.col>.tabs') ||
        root.querySelector('.col').appendChild(
          Object.assign(document.createElement('div'), {
            className: 'tabs',
          }),
        );
      t.insertAdjacentHTML('beforeend', '<button data-a="edit" class="p ed">Déplacer</button>');
    }
  } else
    for (const b of root.querySelectorAll('.col .row:not(.new)>button:first-child')) {
      const t = rowIdentity(b.dataset.a);
      if (!t) continue;
      const c = b.querySelector('.bx.n') ? 'n' : '';
      b.dataset.a = 'rm|' + t.join('|');
      b.setAttribute('aria-label', 'Supprimer');
      b.innerHTML = `<span class="bx rm ${c}">−</span>`;
      const q = t.join('|'),
        w = b.parentNode,
        k = w.querySelector('.ik');
      w.dataset.pk = q;
      k.dataset.a = 'pk|' + q;
      if (w.classList.contains('all'))
        for (const e of w.querySelectorAll('.mt, .mt button')) e.dataset.a = 'pk|' + q;
      k.setAttribute('aria-label', 'Choisir pour déplacer');
      if (session.movePicks.has(q)) w.classList.add('pk');
    }
  if (n == 'cal' && !remote) renderMonthPanel(root);
  paintFocus();
  if (session.movePicks.size || session.pickedTasks.size)
    for (const e of root.querySelectorAll(':is(.rail,.strip,.dd,.col .ps,.pj) [data-a^="go|"]')) {
      const q = e.dataset.a.split('|');
      if (['day', 'week', 'bl', 'proj'].includes(q[1])) {
        e.dataset.a = 'mvto|' + q[1] + '|' + q[2];
        if (!((q[1] == 'day' && q[2] < state.today) || (q[1] == 'week' && q[2] < mondayOf(state.today))))
          e.classList.add('dst');
      }
    }
  remote?.adaptPage(root);
  if (isTranslated()) {
    translateTree(root);
    translationObserver.takeRecords();
  }
  root.querySelector('.col').scrollTop = ct;
  if (n == 'cal' && !remote) monthScroll(root.querySelector('.month-scroll'), position);
  if (session.grownLine) {
    [...root.querySelectorAll(`[data-a="line|${session.grownLine}"]`)]
      .at(-1)
      ?.closest('.row')
      .scrollIntoView({
        block: 'nearest',
      });
    session.grownLine = '';
  }
  const dl = document.getElementById('dl');
  if (dl) dl.scrollLeft = dl0;
  const rw = document.getElementById('rw');
  for (const e of root.querySelectorAll('.rl'))
    if (e.id in session.railScroll) e.scrollTop = session.railScroll[e.id];
  // The current week comes first; earlier ones stay above, by scrolling
  if (!('rw' in session.railScroll)) {
    const j = ws.findIndex(m => m >= mondayOf(state.today)),
      i = j < 0 ? ws.length - 1 : j;
    const place = () => (rw.scrollTop = rw.children[i].offsetTop - rw.children[0].offsetTop);
    place();
    // The page can be drawn before it has its final size, on the very first start or while Android hides
    // its bars: again once it does
    let width = rw.clientWidth;
    const resized = new ResizeObserver(() => {
      if (!rw.isConnected) return resized.disconnect();
      if (rw.clientWidth == width) return;
      width = rw.clientWidth;
      place();
    });
    resized.observe(rw);
  }
  session.justAdded = 0;
  save();
  if (native) {
    reportZones();
    native.painted(true);
  }
};
