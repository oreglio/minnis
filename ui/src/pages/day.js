import { habitsOfDay } from '../habits/habits.js';
import { habitColumn, habitStrip, habitStripHeight } from '../habits/view.js';
import { longDayNames, monthNames } from '../i18n/language.js';
import { renderInk } from '../ink/strokes.js';
import { extraLines, lineCount, lineKey, renderEmptyLine } from '../ink/zones.js';
import { addDays, mondayOf, parseDate } from '../lib/dates.js';
import { activePlaces } from '../notebooks/places.js';
import { PAGE_WIDTH, remote } from '../platform/env.js';
import { shortDay, weekLabel } from '../state/date-labels.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import {
  isVisible,
  notesOfDay,
  openPlaceTasks,
  sortTasks,
  tasksOfDay,
  tasksOfWeek,
} from '../tasks/queries.js';
import {
  doneHeading,
  dropHereButton,
  renderMeetingRow,
  renderPaged,
  renderSection,
  renderTaskRow,
} from '../tasks/rows.js';
import { goTo, renderHeader, renderPill } from '../ui/components.js';

export const dayPages = {
  day(d) {
    return session.showWholeDay ? dayPages.tout(d) : d == state.today ? dayPages.dash() : dayPages.list(d);
  },
  tout(d) {
    const n0 = state.today,
      al = tasksOfDay(d),
      op = al.filter(i => !i.done),
      dn = al.filter(i => i.done),
      dv = dn.filter(isVisible),
      pr = op.filter(i => i.pri).slice(0, 3),
      re = op.filter(i => !pr.includes(i) && i.due < n0),
      au = op.filter(i => !pr.includes(i) && !re.includes(i)),
      G = [
        ['Mes priorités', pr],
        ['Reportées', re],
        [d == n0 ? 'Aujourd’hui' : 'À faire', au],
        ['Faites', dv],
      ].filter(g => g[1].length),
      can = !remote && d >= n0 && !currentNotebook().arch;
    // Une colonne si tout y tient, avec tous les détails ; sinon deux, et des pages au-delà
    const R = [];
    for (const [t, l] of G) {
      session.listContents.push(l.map(i => i.id));
      R.push(
        {
          t,
          n: l.length,
        },
        ...l.map(i => ({
          i,
        })),
      );
    }
    if (can)
      R.push({
        w: 1,
      });
    // Lignes aérées : on les resserre si ça évite une deuxième page
    const rh =
        R.length <= Math.floor(418 / state.rh) * 2 - 1
          ? state.rh
          : Math.min(state.rh, Math.max(22, Math.floor(418 / Math.ceil((R.length + 1) / 2)))),
      H = Math.floor(418 / rh);
    const pack = h => {
        const c = [[]];
        for (const x of R) {
          const z = c.at(-1);
          if (z.length >= h || (x.t && z.length >= h - 1)) c.push([]);
          c.at(-1).push(x);
        }
        return c;
      },
      one = R.length <= H;
    let c = pack(H);
    if (c.length > 2) c = pack(H - 1);
    const pg = Math.ceil(c.length / 2),
      p = Math.min(session.listPages.d || 0, pg - 1),
      v = c.slice(p * 2, p * 2 + 2),
      w = one ? PAGE_WIDTH - 20 : 190;
    return (
      renderHeader(
        `${weekLabel(d)} / ${parseDate(d).getDate()} ${monthNames[parseDate(d).getMonth()].toUpperCase()} ${parseDate(d).getFullYear()}`,
        d == n0 ? 'Aujourd’hui' : longDayNames[parseDate(d).getDay()] + ' ' + parseDate(d).getDate(),
        `${longDayNames[parseDate(d).getDay()]} / ${dn.length} faite${dn.length > 1 ? 's' : ''} sur ${al.length}`,
        d == n0
          ? ''
          : renderPill('‹', goTo('day', addDays(d, -1))) +
              renderPill(shortDay(d), goTo('day', d), 1) +
              renderPill('›', goTo('day', addDays(d, 1))),
      ) +
      `<div class="dal"><b>${doneHeading('Toutes les tâches', dn.length)}</b>${dropHereButton('')}${renderPill('Réduire', 'dalloff')}</div><div class="${one ? '' : 'duo dau'}" style="--rh:${rh}">${v
        .map(
          q =>
            `<div>${q
              .map(x =>
                x.t
                  ? `<h3 class="dag">${x.t} <span>${x.n}</span></h3>`
                  : x.w
                    ? renderEmptyLine('t', d, '', w)
                    : renderTaskRow(
                        x.i,
                        one
                          ? {}
                          : {
                              half: 1,
                            },
                      ),
              )
              .join('')}</div>`,
        )
        .join('')}</div>` +
      (pg > 1
        ? `<div class="row mr"><i></i><span>${p ? `<button data-a="cutp|d|${p - 1}"><b>‹ Précédentes</b></button>` : ''}${
            p < pg - 1
              ? `<button data-a="cutp|d|${p + 1}"><b>${
                  c
                    .slice(p * 2 + 2)
                    .flat()
                    .filter(x => x.i).length
                } de plus ›</b></button>`
              : ''
          }</span></div>`
        : '')
    );
  },
  dash() {
    const d = state.today,
      isL = i => i.due && i.due < d && (!i.done || i.done == d) && !i.w,
      L0 = sortTasks(openPlaceTasks().filter(isL)),
      L = L0.filter(isVisible),
      lo = L.filter(i => !i.done).length,
      now = sortTasks(openPlaceTasks().filter(i => !isL(i) && (i.done ? i.done == d : i.due == d))),
      nd = [...now, ...L0].filter(i => i.done).length,
      pr = now.filter(i => i.pri && isVisible(i)).slice(0, 3),
      rest = now.filter(i => !pr.includes(i) && isVisible(i)),
      ms = state.meets.filter(m => m.d == d).sort((a, b) => (a.h || 'z').localeCompare(b.h || 'z')),
      k = notesOfDay(d),
      wn = tasksOfWeek(mondayOf(d)).filter(i => !i.done).length;
    // À gauche les tâches, sur toute la hauteur (et les décisions du jour, s'il y en a) ; à droite Réunions et Notes se partagent la place.
    const dc = k.filter(i => i.k == 'd'),
      nn = k.filter(i => i.k == 'n'),
      lt = (a, b) => Math.min(a.length, b),
      nl = lt(L, habitStripHeight(d) ? 2 : 3),
      pl = habitStripHeight(d) && L.length ? Math.min(3, pr.length + 1) : 3,
      room = (x, r) =>
        Math.floor(
          (x - habitStripHeight(d, r) - pl * state.rh - (L.length ? 39 + nl * state.rh : 0)) / state.rh,
        ),
      hr = room(378, 2) < 6 ? 1 : 2,
      fit = x => Math.max(3, room(x, hr));
    const kd = lt(dc, 2),
      dh = kd ? kd + 1 : 0,
      cards =
        activePlaces('P').length && fit(303) - 1 >= Math.max(lt(rest, 3) + dh, lt(ms, 2) + lt(nn, 2) + 2),
      n = fit(cards ? 303 : 378) - 1,
      tl = n + 1 - dh;
    // Moitié-moitié ; une liste courte laisse ses lignes à l'autre
    let hm = Math.floor(n / 2),
      hn = n - hm;
    if (ms.length + 1 > hm) hm = Math.max(hm, Math.min(ms.length + 1, n - Math.min(hn, nn.length + 1)));
    else if (nn.length + 1 > hn) hm = n - Math.min(nn.length + 1, n - Math.min(hm, ms.length + 1));
    hn = n - hm;
    const nb = (a, h) => (a.length < h ? a.length : h > 2 ? h - 1 : h),
      nm = nb(ms, hm),
      kn = nb(nn, hn),
      nt = nb(rest, tl),
      plus = q => Math.max(0, extraLines(lineKey(q, d))),
      bm = hm - nm,
      bn2 = hn - kn,
      half = (l, k, b, q, o, f, w = 160) =>
        b > 0 || extraLines(lineKey(q, d)) > 0
          ? renderSection(l, k, f, q, d, '', w, Math.max(1, b - plus(o)), 1)
          : renderPaged(l, k, f);
    const pj = activePlaces('P')
      .map(c => [
        c,
        sortTasks(
          openPlaceTasks().filter(i => i.place == c && !i.done),
          'pl|' + c,
        ),
      ])
      .sort((a, b) => (b[1].length > 0) - (a[1].length > 0) || a[0].localeCompare(b[0]))
      .slice(0, 4);
    return (
      renderHeader(
        `${weekLabel(d)} / ${parseDate(d).getDate()} ${monthNames[parseDate(d).getMonth()].toUpperCase()} ${parseDate(d).getFullYear()}`,
        'Aujourd’hui',
        session.message
          ? session.message + ' &nbsp;<button data-a="undo"><b>Annuler</b></button>'
          : `${longDayNames[parseDate(d).getDay()]} / ${nd} faite${nd > 1 ? 's' : ''} sur ${now.length + L0.length}`,
      ) +
      `<div class="strip">${[0, 1, 2, 3, 4, 5, 6]
        .map(i => addDays(mondayOf(d), i))
        .map(x => {
          const t = x < d ? 0 : tasksOfDay(x).filter(i => !i.done).length,
            r = state.meets.filter(m => m.d == x).length;
          return `<button class="p ${x == d ? 'on' : ''}" data-a="${goTo('day', x)}">${shortDay(x)}<small>${x < d ? 'passé' : [t && t + ' à faire', r && r + ' réu.'].filter(Boolean).join(', ') || 'libre'}</small></button>`;
        })
        .join('')}</div>` +
      (L.length
        ? `<section class="late"><header><b>${lo ? `${lo} reportée${lo > 1 ? 's' : ''}` : 'Reportées, tout est fait'}</b>${lo ? renderPill('Tout garder', 'keepall') + renderPill('Trier ›', goTo('tri', ''), 1) : ''}</header>${renderPaged(L, nl, i => renderTaskRow(i))}</section>`
        : '') +
      `<section class="pr3"><b>Mes priorités ${dropHereButton(1)}</b>${pr.map(i => renderTaskRow(i)).join('')}${Array(
        pl - pr.length,
      )
        .fill(renderEmptyLine('p', d, '', PAGE_WIDTH - 40))
        .join('')}</section>` +
      habitStrip(d, hr) +
      `<div class="duo"><div><h3 class="${wn ? 'hds' : ''}">${doneHeading('À faire', nd)} <span class="mo2">${dropHereButton('') ? dropHereButton('') : (wn ? `<button class="more" data-a="${goTo('week', mondayOf(d))}">Semaine : ${wn} ›</button>` : '') + '<button class="more" data-a="piocher">Piocher ›</button>'}</span></h3>${half(
        rest,
        nt,
        tl - nt,
        't',
        '',
        i =>
          renderTaskRow(i, {
            half: 1,
          }),
        190,
      )}${
        kd
          ? `<h3>Décisions</h3>${renderPaged(dc, kd, i =>
              renderTaskRow(i, {
                half: 1,
              }),
            )}`
          : ''
      }</div><div><h3>Réunions${ms.length ? '' : ' <span>aucune</span>'}</h3>${half(ms, nm, bm, 'm', 'n', m => renderMeetingRow(m, 0, 1))}<h3>Notes</h3>${half(
        nn,
        kn,
        bn2,
        'n',
        'm',
        i =>
          renderTaskRow(i, {
            half: 1,
          }),
      )}</div></div>` +
      (cards
        ? `<h3>Projets <span>la prochaine action de chacun</span></h3><div class="pj">${pj.map(([c, t]) => `<button data-a="${goTo('proj', c)}" aria-label="Projet ${c}"><span><b>${c}</b>${t.length} ouverte${t.length > 1 ? 's' : ''}</span>${t[0] ? renderInk(t[0], 15) : '<span>Rien d’ouvert</span>'}</button>`).join('')}</div>`
        : '')
    );
  },
  list(d) {
    if (session.showWholeDay) return dayPages.tout(d);
    const al0 = tasksOfDay(d),
      al = al0.filter(isVisible),
      pr = al.filter(i => i.pri).slice(0, 3),
      up = d < state.today ? '' : dropHereButton(1),
      hl = habitsOfDay(d),
      k = notesOfDay(d),
      ms = state.meets.filter(m => m.d == d).sort((a, b) => (a.h || 'z').localeCompare(b.h || 'z')),
      t = al.filter(i => !pr.includes(i)),
      hn = Math.min(hl.length, 5),
      n =
        Math.floor((388 - (pr.length || up ? 18 + pr.length * state.rh : 0)) / state.rh) -
        Math.max(0, hn - Math.min(ms.length, 4) - lineCount('m', d));
    const nk = Math.max(...['d', 'n'].map(x => Math.min(3, k.filter(i => i.k == x).length))),
      nm = Math.min(ms.length, 4),
      room = n - nk - nm - 2 - Math.max(lineCount('d', d), lineCount('n', d)) - lineCount('m', d) + 2,
      nt = Math.min(t.length, Math.max(2, n - nk - nm - 3)),
      late = al.filter(i => !i.done && i.due < state.today).length;
    return (
      renderHeader(
        `${weekLabel(d)} / ${parseDate(d).getDate()} ${monthNames[parseDate(d).getMonth()].toUpperCase()} ${parseDate(d).getFullYear()}`,
        d == state.today ? 'Aujourd’hui' : longDayNames[parseDate(d).getDay()] + ' ' + parseDate(d).getDate(),
        d == state.today
          ? longDayNames[parseDate(d).getDay()] +
              (late
                ? ` / ${late} tâche${late > 1 ? 's' : ''} reportée${late > 1 ? 's' : ''} automatiquement`
                : '')
          : d < state.today
            ? al.length
              ? `${al.length} faite${al.length > 1 ? 's' : ''} ce jour`
              : 'Rien de coché ce jour'
            : 'À venir',
        d == state.today
          ? ''
          : renderPill('‹', goTo('day', addDays(d, -1))) +
              renderPill(shortDay(d), goTo('day', d), 1) +
              renderPill('›', goTo('day', addDays(d, 1))),
      ) +
      (pr.length || up
        ? `<section class="pr3"><b>Mes priorités ${up}</b>${pr.map(i => renderTaskRow(i)).join('')}</section>`
        : '') +
      `<div class="duo"><div><h3>Décisions</h3>${renderSection(
        k.filter(i => i.k == 'd'),
        3,
        i =>
          renderTaskRow(i, {
            half: 1,
          }),
        'd',
        d,
        '',
        190,
      )}</div><div><h3>Notes</h3>${renderSection(
        k.filter(i => i.k == 'n'),
        3,
        i =>
          renderTaskRow(i, {
            half: 1,
          }),
        'n',
        d,
        '',
        160,
      )}</div></div>` +
      (d < state.today
        ? t.length
          ? `<h3>Fait</h3>${renderPaged(t, nt, i =>
              renderTaskRow(i, {
                nolate: 1,
              }),
            )}`
          : ''
        : `<h3>${doneHeading('À faire', al0.filter(i => i.done).length)} ${dropHereButton('')}</h3>${renderSection(t, nt, i => renderTaskRow(i), 't', d, '', undefined, Math.max(1, room - nt), 1)}`) +
      (hn
        ? `<div class="duo"><div><h3>Réunions</h3>${renderSection(ms, 4, m => renderMeetingRow(m, 0, 1), 'm', d, '', 190)}</div><div><h3>Habitudes <span class="mo2"><button class="more" data-a="${goTo('hab', '')}">Grille ›</button></span></h3>${habitColumn(hl, d, 5)}</div></div>`
        : `<h3>Réunions</h3>${renderSection(ms, 4, m => renderMeetingRow(m), 'm', d)}`)
    );
  },
};
