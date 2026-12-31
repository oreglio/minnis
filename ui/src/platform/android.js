import { actions } from '../actions/registry.js';
import { signatureOf } from '../ink/strokes.js';
import { flushDrafts } from '../input/drafts.js';
import { endStroke } from '../input/pen.js';
import { syncCalendar } from '../meetings/meetings.js';
import { currentDate, native, root } from './env.js';
import { readNext, receiveReading } from '../reading/convert.js';
import { receiveTitle } from '../reading/title.js';
import { refreshSearch } from '../reading/search.js';
import { firstView } from '../settings/my-pages.js';
import { session } from '../state/session.js';
import { currentNotebook, save, saveError, state, watchSaves } from '../state/store.js';
import { appliedOperations, applyOperation } from '../sync/operations.js';
import { updateStatus } from '../sync/status.js';
import { isDayView } from '../tasks/rows.js';
import { render } from '../ui/refresh.js';

// Visible writing zones, in screen pixels, for the fast ink
export const reportZones = () => {
  if (!native) return;
  const k = devicePixelRatio,
    R = r => [r.left * k, r.top * k, r.right * k, r.bottom * k],
    cut = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  const c = R((root.querySelector('.month-scroll') || root.querySelector('.col')).getBoundingClientRect()),
    l = [],
    meet = state.view[0] == 'meet' || state.view[0] == 'note';
  if (!(session.lassoDraft && !session.popup))
    for (const z of root.querySelectorAll(session.popup ? '.pop svg.zone' : '.col svg.zone')) {
      const d = z.dataset;
      if (
        (currentNotebook().arch && !d.name && d.new != 'q||') ||
        (!session.popup && state.tool == 'lasso' && d.z != 'cfg') ||
        (d.z && meet && state.tool != 'pen')
      )
        continue;
      const r = R(z.getBoundingClientRect()),
        a = session.popup ? r : cut(r, c);
      if (a[2] <= a[0] || a[3] <= a[1]) continue;
      const m = z.getScreenCTM();
      l.push({
        r: a,
        c: d.z || d.name || d.month ? a : session.popup ? R(root.getBoundingClientRect()) : c,
        w: state.pw * (state.bold ? 2.2 : 1) * m.a * k,
        h: [...z.querySelectorAll('[data-a]'), ...(z.closest('.qk')?.querySelectorAll('button') || [])].map(
          e => R(e.getBoundingClientRect()),
        ),
      });
    }
  native.zones(JSON.stringify(l));
};
export function connectAndroid() {
  if (native) {
    const wait = (() => {
      let t;
      return () => {
        clearTimeout(t);
        t = setTimeout(() => {
          if (session.clearing) return;
          reportZones();
          native.painted(true);
        }, 80);
      };
    })();
    root.addEventListener('scroll', wait, true);
    addEventListener('resize', wait);
    const day = () => {
      const d = currentDate();
      if (session.stroke || d == state.today) return;
      flushDrafts();
      const v = state.view;
      state.today = d;
      session.history = [];
      session.recenter = true;
      if (['home', 'day', 'list'].includes(v[0])) state.view = firstView(v);
      render();
    };
    setInterval(day, 30000);
    const sync = () => {
      if (session.popup || session.lassoDraft) return;
      const last = state.agAt;
      if (syncCalendar()) {
        // Returning from the calendar app can remove the occurrence we were looking at.
        if (state.view[0] == 'meet' && !state.meets.some(m => m.id == state.view[1])) {
          actions.back();
          render();
        } else if (state.view[0] == 'meet' || state.view[0] == 'note') save();
        else render();
      } else if (last != state.agAt) save();
    };
    setTimeout(sync, 1200);
    setInterval(() => document.hidden || sync(), 300000);
    const show = () => {
      if (state.view[0] == 'meet' || state.view[0] == 'note') return;
      session.stroke || session.popup || session.lassoDraft || Object.keys(session.drafts).length
        ? setTimeout(show, 2000)
        : render();
    };
    // Outside the page, so that no drawing and no gesture erases it. Tries again by itself.
    watchSaves(error => {
      const alert = document.getElementById('unsaved');
      if (!error) return alert?.remove();
      (
        alert ||
        document.body.appendChild(
          Object.assign(document.createElement('div'), { id: 'unsaved', role: 'alert' }),
        )
      ).textContent = 'Pas enregistré : ' + error + '. Garde Minnis ouvert et libère de la place.';
    });
    setInterval(() => saveError && !session.stroke && save(), 5000);
    session.updateAvailable = !!updateStatus()?.name;
    window.folio = {
      ops(l) {
        // A request whose target has not arrived yet stays on the server: it will come back
        const settled = l.filter(o => applyOperation(o) != 'waiting');
        appliedOperations.push(...settled);
        save();
        if (saveError) return;
        if (settled.length) native.opsDone(JSON.stringify(settled.map(o => o.id)));
        show();
      },
      sync() {
        session.updateAvailable = !!updateStatus()?.name;
        if (state.view[0] == 'cfg' && !session.stroke) render();
      },
      read(answer) {
        const rest = receiveTitle(answer);
        if (rest) receiveReading(rest);
      },
      reader(e) {
        session.readingError = e || '';
        readNext();
        refreshSearch();
      },
      wake() {
        day();
        sync();
      },
      agenda() {
        actions.ag('result');
        render();
      },
      calendarTitle(request, result) {
        const p = session.popup;
        if (p?.t != 'calendarTitle' || !p.pending || p.request != request || p.b != state.book) return;
        const m = state.meets.find(x => x.id == p.id),
          r = Array.isArray(result) && result[0];
        p.pending = false;
        root.querySelector('#titleReading')?.remove();
        if (m && signatureOf(m.e) == p.sig && r && r.b == p.b && r.k == 't' + p.id && r.sig == p.sig) {
          // Keep the keyboard open if the user has already focused the field.
          const input = root.querySelector('#calendarTitle');
          input.value = r.t.trim().slice(0, 300);
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      },
      calendarEditorUnavailable() {
        session.popup = { t: 'calendarEditorError' };
        render();
      },
      calendarPermission(link, granted) {
        actions.removalPermission(link, granted);
        render();
      },
      sleep() {
        if (session.stroke) endStroke();
        if (flushDrafts()) render();
        else save();
      },
      tell(t) {
        session.dataNotice = t;
        if (state.view[0] == 'cfg') render();
      },
      back() {
        if (session.popup || session.lassoDraft) {
          session.popup = session.lassoDraft = null;
          render();
          return true;
        }
        if (session.habitSelection) {
          session.habitSelection = null;
          render();
          return true;
        }
        if (session.moveMode) {
          session.moveMode = false;
          render();
          return true;
        }
        if (session.showWholeDay && isDayView()) {
          session.showWholeDay = false;
          render();
          return true;
        }
        if (state.view[0] == 'home') return false;
        flushDrafts();
        if (state.back.length) actions.back();
        else state.view = ['home', ''];
        render();
        return true;
      },
    };
  }
}
