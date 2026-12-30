import { ultrafocusItems, ultrafocusOrder } from '../focus/focus.js';
import { dayNames, longDayNames, monthNames } from '../i18n/language.js';
import { applyCase, inkOf, readTextOf, renderInk } from '../ink/strokes.js';
import { parseDate } from '../lib/dates.js';
import { escapeHtml } from '../lib/text.js';
import { PAGE_WIDTH } from '../platform/env.js';
import { session } from '../state/session.js';
import { state } from '../state/store.js';
import { hasNotes } from '../tasks/queries.js';
import { goTo } from '../ui/components.js';

export const focusPages = {
  ult() {
    const l = ultrafocusItems(),
      o = ultrafocusOrder(),
      t = l.filter(i => i.k),
      dn = t.filter(i => i.done),
      cur = t.find(i => !i.done) || (t.length ? null : l[0]),
      rest = [...o.filter(i => i != cur), ...dn],
      d = state.today,
      nb = i => (i.done ? dn.indexOf(i) + 1 : dn.length + o.filter(x => x.k).indexOf(i) + 1);
    // La place se partage : un grand bloc, puis autant de lignes qu’il faut
    const H = cur ? [470, 350, 296, 236, 212, 212, 212][rest.length] || 156 : rest.length > 8 ? 110 : 200,
      r = Math.max(
        22,
        Math.min(
          cur ? 56 : 40,
          Math.floor((528 - 26 - 10 - H - (session.quickNote ? 46 : 30) - 24) / Math.max(1, rest.length)),
        ),
      ),
      z = Math.min(28, Math.round(r * 0.6)),
      op = i => goTo(i.k ? 'item' : 'meet', i.id),
      ty =
        cur &&
        (readTextOf(cur) ||
          (inkOf(cur).length && inkOf(cur).every(e => e.t)
            ? inkOf(cur)
                .map(e => e.t)
                .join(' ')
            : '')),
      n = ty ? ty.length : 0,
      big = H > 280 ? 1.25 : 1;
    // Une idée qui passe se note sans quitter la page. Écrite puis oubliée, elle est gardée quand même.
    const note = session.quickNoteKept ? 'kept' : session.quickNote;
    const kept = { day: 'Aujourd’hui', focus: 'Focus' }[session.quickNotePlace] || 'Gardé';
    if (note == 'kept') session.quickNote = session.quickNoteKept = 0;
    session.quickNotePlace = '';
    const open = note == 'open' || note == 'empty',
      foot = open
        ? `<div class="ulw"><div class="qk ulq"><svg class="zone" data-new="q||" viewBox="0 0 ${PAGE_WIDTH - 158} 34" role="img" aria-label="Écrire une note rapide"><rect width="${PAGE_WIDTH - 158}" height="34" fill="#fff" fill-opacity="0"/></svg><button class="p on" data-a="keepq">Garder</button>${note == 'empty' ? '<em>Écris d’abord quelque chose</em>' : ''}</div><button class="ulto" data-a="keepq|day" aria-label="Garder dans Aujourd’hui"><small>${dayNames[parseDate(d).getDay()]}</small><b>${parseDate(d).getDate()}</b></button><button class="ulto" data-a="keepq|focus" aria-label="Garder dans le Focus"><svg viewBox="0 0 24 28" aria-hidden="true"><path d="M12 1.500v8M8.500 6.500l3.500 3.500 3.500-3.500M2 20s3.700-6 10-6 10 6 10 6-3.700 6-10 6-10-6-10-6z"/><circle cx="12" cy="20" r="2.600"/></svg></button></div>`
        : `<div class="ulp">${t.length > 1 ? `<span role="img" aria-label="${dn.length} faite${dn.length > 1 ? 's' : ''} sur ${t.length}">${t.map((_, k) => `<i class="${k < dn.length ? 'on' : ''}"></i>`).join('')}</span>` : ''}<button class="uln2" data-a="ulq" aria-label="Noter vite">${note == 'kept' ? `<b>✓ <span>${kept}</span></b>` : ''}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M5 16l1-4L16.500 1.500l3 3L9 15z"/></svg></button></div>`;
    return (
      `<div class="ulh"><span>${longDayNames[parseDate(d).getDay()]} ${parseDate(d).getDate()} ${monthNames[parseDate(d).getMonth()]}</span><button data-a="back">Quitter</button></div>` +
      (cur
        ? `<section class="ulz" style="--h:calc(${H}*var(--u));--z:${(n < 16 ? 34 : n < 34 ? 27 : n < 70 ? 21 : H < 200 ? 13 : 16) * big}"><div><span>Maintenant</span><span>${cur.k ? cur.place || '' : cur.h || ''}</span></div><button class="ulk" data-a="${op(cur)}" aria-label="Ouvrir la fiche">${ty ? `<span class="tw raw">${escapeHtml(applyCase(ty))}</span>` : renderInk(cur, 60)}</button><div>${cur.k ? `<button class="ulf" data-a="chk|${cur.id}">✓ <span>Fait</span></button>` : '<span></span>'}<span>${hasNotes(cur) ? 'Avec des notes' : ''}</span></div></section>`
        : `<div class="ule" style="flex:none;height:calc(${H}*var(--u))">C’est fait.</div>`) +
      `<div class="uls" style="--r:calc(${r}*var(--u));--m:calc(${Math.min(26, Math.round(r * 0.52))}*var(--u))">${rest.map(i => `<div class="ulr ${i.done ? 'done' : ''}">${i.k && !i.done ? `<button class="uln" data-a="ulnow|${i.id}" aria-label="Faire maintenant">${nb(i)}</button>` : i.k ? `<b class="uln">${nb(i)}</b>` : `<b class="hr">${i.h || '—'}</b>`}<button class="ulk" data-a="${op(i)}" aria-label="Ouvrir la fiche">${renderInk(i, z)}</button>${!i.done && (i.k || o.indexOf(i) > 1) ? `<button class="ulu" data-a="ulup|${i.id}" aria-label="Monter">↑</button>` : '<span></span>'}${i.k ? `<button data-a="chk|${i.id}" role="checkbox" aria-checked="${!!i.done}" aria-label="Fait"><span class="bx n ${i.done ? 'on' : ''}"></span></button>` : '<span></span>'}</div>`).join('')}</div>` +
      foot
    );
  },
};
