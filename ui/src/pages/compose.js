import {
  homeHeader,
  lateBox,
  nowRow,
  priorityBox,
  projectCards,
  quickNote,
  resumeCards,
  todayHeader,
  weekLink,
  weekStrip,
} from './blocks.js';
import { habitStrip, habitStripHeight } from '../habits/view.js';
import { lineKey, renderEmptyLines } from '../ink/zones.js';
import { mondayOf } from '../lib/dates.js';
import { shownPlaces } from '../notebooks/places.js';
import { shownBlocks } from '../settings/my-pages.js';
import { session } from '../state/session.js';
import { currentNotebook, state } from '../state/store.js';
import {
  isVisible,
  notesOfDay,
  openPlaceTasks,
  recentNotes,
  sortTasks,
  tasksOfWeek,
  todayEverywhere,
} from '../tasks/queries.js';
import {
  doneToggle,
  dropHereButton,
  isDayView,
  renderMeetingRow,
  renderPaged,
  renderSection,
  renderTaskRow,
} from '../tasks/rows.js';

// Home and Today, made of the blocks the person chose. Boxes keep their height; lists share what is left.

const ROOM = 474; // under the title, in page units
const HEADING = 27;
const byTime = (a, b) => (a.h || 'z').localeCompare(b.h || 'z');

// Gives `total` lines to lists: first what each needs, the shortest first, then the rest evenly
export const shareLines = (needs, total) => {
  if (!needs.length) return [];
  const got = needs.map(() => 1);
  for (let left = total - needs.length; left > 0; left--) {
    const wanting = got.map((_, k) => k).filter(k => got[k] < needs[k]),
      among = wanting.length ? wanting : got.map((_, k) => k);
    got[among.reduce((a, b) => (got[b] < got[a] ? b : a))]++;
  }
  return got;
};

// What the lists hold. A block that is hidden gives its lines to the one that would have them otherwise:
// a postponed task or a priority never disappears from the page
const contents = (page, on) => {
  const d = state.today,
    has = k => on.includes(k),
    isLate = i => i.due && i.due < d && (!i.done || i.done == d) && !i.w,
    late0 = sortTasks(openPlaceTasks().filter(isLate)),
    now0 = sortTasks(openPlaceTasks().filter(i => !isLate(i) && (i.done ? i.done == d : i.due == d))),
    late = has('late') ? late0.filter(isVisible) : [],
    pool = [...(has('late') ? [] : late0), ...now0].filter(isVisible),
    prio = has('prio') ? pool.filter(i => i.pri).slice(0, 3) : [],
    all = todayEverywhere();
  return {
    done: [...late0, ...now0].filter(i => i.done).length,
    total: late0.length + now0.length,
    late,
    prio,
    todo: pool.filter(i => !prio.includes(i)),
    meet: state.meets.filter(m => m.d == d).sort(byTime),
    notes: notesOfDay(d).sort((a, b) => (b.k == 'd') - (a.k == 'd')),
    week: tasksOfWeek(mondayOf(d)).filter(i => !i.done),
    nowDone: all.filter(e => e.i?.done).length,
    now: all
      .filter(e => !(state.hdn && e.i?.done))
      .filter(e => !(e.m && has('meet')) && !(e.i && prio.some(i => i.id == e.i.id))),
    page,
  };
};

// Lines of a list, then at least one to write on
const list = (rows, lines, row, kind, due, width) => {
  const shown = rows.length < lines ? rows.length : lines > 2 ? lines - 1 : lines,
    free = lines - shown;
  // Tasks of the week are not on the page of the whole day
  const whole = kind == 't' && due[0] != 'W' && isDayView();
  if (currentNotebook().arch)
    return renderPaged(rows, lines, row, '', whole) || '<div class="empty">Rien ici.</div>';
  return free > 0 || state.ln?.[lineKey(kind, due)]
    ? renderSection(rows, shown, row, kind, due, '', width, Math.max(1, free), 1)
    : renderPaged(rows, shown, row, '', whole);
};
const hideToggle = (label, n) => `<button class="hdt" data-a="hdn">${label}</button>${doneToggle(n)}`;

const LISTS = {
  now: {
    wide: 1,
    draw(c, lines) {
      const cut = !session.showAllNow && c.now.length > lines,
        rows = cut ? c.now.slice(0, lines - 1) : c.now,
        wide = rows.some(e => e.m),
        allDone = !rows.length && c.nowDone > 0,
        free = lines - rows.length - (allDone ? 1 : 0),
        write = !currentNotebook().arch && !cut;
      return `<h3>${hideToggle('Maintenant', c.nowDone)}</h3>${rows.map(e => nowRow(e, wide)).join('')}${
        allDone
          ? '<div class="empty">Tout est fait.</div>'
          : rows.length || write
            ? ''
            : '<div class="empty">Rien pour aujourd’hui.</div>'
      }${
        cut
          ? `<div class="row hm${wide ? ' hmh' : ''}"><i></i><button data-a="allnow"><b>${c.now.length - rows.length} de plus ›</b></button></div>`
          : write && free > 0
            ? renderEmptyLines('t', state.today, '', undefined, free, 1)
            : ''
      }`;
    },
  },
  todo: {
    draw(c, lines, half, width) {
      const w = mondayOf(state.today),
        drop = dropHereButton(''),
        links =
          drop || weekLink(c.week.length, w) + '<button class="more" data-a="piocher">Piocher ›</button>';
      return `<h3 class="${c.week.length ? 'hds' : ''}">${hideToggle('À faire', c.done)} <span class="mo2">${links}</span></h3>${list(c.todo, lines, i => renderTaskRow(i, half ? { half: 1, late: 1 } : {}), 't', state.today, width)}`;
    },
  },
  meet: {
    draw: (c, lines, half, width) =>
      `<h3>Réunions${c.meet.length ? '' : ' <span>aucune</span>'}</h3>${list(c.meet, lines, m => renderMeetingRow(m, 0, half), 'm', state.today, width)}`,
  },
  notes: {
    draw: (c, lines, half, width) =>
      `<h3>Notes</h3>${list(c.notes, lines, i => renderTaskRow(i, half ? { half: 1 } : {}), 'n', state.today, width)}`,
  },
  week: {
    draw(c, lines, half, width) {
      const w = mondayOf(state.today);
      return `<h3>Cette semaine <span>sans jour précis</span></h3>${list(c.week, lines, i => renderTaskRow(i, half ? { half: 1 } : {}), 't', 'W' + w, width)}`;
    },
  },
};
// Boxes: their height, and how they draw. Without anything to say, they take no room
const BOXES = {
  note: () => [62, quickNote],
  resume: () => [recentNotes().length ? 92 : 0, resumeCards],
  strip: () => [38, weekStrip],
  late: (c, small) => {
    const n = Math.min(c.late.length, small ? 2 : 3);
    return [n ? 40 + n * state.rh : 0, () => lateBox(c.late, n)];
  },
  prio: (c, small) => {
    const n = small ? Math.min(3, c.prio.length + 1) : 3;
    return [29 + n * state.rh, () => priorityBox(c.prio, n)];
  },
  hab: () => {
    const h = habitStripHeight(state.today, 1);
    return [h, () => habitStrip(state.today, 1)];
  },
  proj: () => [shownPlaces('P').length ? 76 : 0, projectCards],
};

// Neighbouring lists stand side by side: the first on the left, the two next on the right, and so on
const arrange = on => {
  const strips = [];
  for (const k of on) {
    const last = strips.at(-1);
    if (!LISTS[k]) strips.push({ box: k });
    else if (LISTS[k].wide || !last?.lists || LISTS[last.lists[0]].wide) strips.push({ lists: [k] });
    else last.lists.push(k);
  }
  for (const s of strips)
    if (s.lists)
      s.columns =
        s.lists.length < 2
          ? [s.lists]
          : [
              s.lists.filter((_, i) => i % 4 == 0 || i % 4 == 3),
              s.lists.filter((_, i) => i % 4 == 1 || i % 4 == 2),
            ];
  return strips;
};

// tight: a list no longer has two lines, the page is full. Boxes give some of their lines first
export const composePage = (page, small) => {
  const on = shownBlocks(page),
    c = contents(page, on),
    strips = arrange(on),
    need = k => c[k].length + 1,
    sum = l => l.reduce((a, b) => a + b, 0);
  let room = ROOM;
  for (const s of strips)
    if (s.box) {
      [s.height, s.draw] = BOXES[s.box](c, small);
      room -= s.height;
    } else room -= HEADING * Math.max(...s.columns.map(l => l.length));
  const lists = strips.filter(s => s.lists),
    total = Math.floor(room / state.rh),
    lines = shareLines(
      lists.map(s => Math.max(...s.columns.map(l => sum(l.map(need))))),
      total,
    );
  lists.forEach((s, n) => (s.lines = lines[n]));
  const least = Math.min(...lists.map(s => s.lines / Math.max(...s.columns.map(l => l.length))), 9);
  const tight = least < 2 || total < sum(lines);
  if (tight && !small) return composePage(page, true);
  const column = (keys, n, half, width) => {
    const each = shareLines(keys.map(need), n);
    return keys.map((k, i) => LISTS[k].draw(c, each[i], half, width)).join('');
  };
  return {
    tight,
    html:
      (page == 'home' ? homeHeader() : todayHeader(c.done, c.total)) +
      (strips
        .map(s =>
          s.box
            ? s.height
              ? s.draw()
              : ''
            : s.columns.length < 2
              ? column(s.columns[0], s.lines, 0)
              : `<div class="duo">${s.columns.map((l, n) => `<div>${column(l, s.lines, 1, n ? 160 : 190)}</div>`).join('')}</div>`,
        )
        .join('') || '<div class="empty">Rien à afficher. Choisis des blocs dans Réglages, Mes pages.</div>'),
  };
};
