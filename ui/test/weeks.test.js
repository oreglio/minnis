import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIST_LENGTH, weekList, weekYearPage } from '../src/notebooks/weeks.js';
import { weekMonth } from '../src/state/date-labels.js';
import { currentNotebook, state } from '../src/state/store.js';
import { actions } from '../src/actions/registry.js';
import { notebooksActions } from '../src/actions/notebooks.js';
import { applyMove } from '../src/sync/operations.js';
import { newNotebook, task } from './state.js';

// Today is 2026-12-30, in the week of Monday 28
const notebook = (from, to) => {
  newNotebook();
  Object.assign(currentNotebook(), { from, to });
};
// Follows "after" from the first page to the last
const readAll = (show, start) => {
  const seen = [];
  for (let page = show(start), n = 0; n < 50; n++) {
    seen.push(...page.weeks);
    if (!page.after) return seen;
    page = show(page.after);
  }
  throw new Error('endless');
};

test('without dates, the list starts two weeks ago and has no end', () => {
  newNotebook();
  const l = weekList('');
  assert.equal(l.weeks.length, LIST_LENGTH);
  assert.equal(l.weeks[0], '2026-12-14');
  assert.equal(l.weeks[2], '2026-12-28');
  assert.ok(l.before && l.after);
  assert.deepEqual(weekList(l.after).before, l.weeks[0]);
});

test('without dates, the year is a calendar year, each week once', () => {
  newNotebook();
  const y = weekYearPage('');
  assert.equal(y.year, 2026);
  assert.equal(y.weeks.length, 53);
  const next = weekYearPage(y.after);
  assert.equal(next.year, 2027);
  assert.equal(next.weeks[0], '2027-01-04');
  assert.equal(next.weeks.length, 52);
  assert.equal(weekYearPage(next.before).year, 2026);
});

test('a one-year notebook shows its own weeks only, and fits on one page', () => {
  notebook('2027-01-01', '2027-12-31');
  const y = weekYearPage('');
  assert.equal(y.weeks[0], '2026-12-28');
  assert.equal(y.weeks.at(-1), '2027-12-27');
  assert.equal(y.before + y.after, '');
  const l = weekList('');
  assert.equal(l.weeks[0], '2026-12-28');
  assert.equal(l.before, '');
});

test('every week of the notebook can be reached, in both views', () => {
  for (const [from, to] of [
    ['2026-09-01', '2027-06-30'],
    ['2026-12-28', '2027-01-20'],
    ['2026-01-05', '2028-01-31'],
    ['2020-01-01', '2020-12-31'],
    ['2029-02-10', '2030-05-01'],
  ]) {
    notebook(from, to);
    const all = readAll(weekYearPage, from);
    assert.ok(all[0] <= from && all.at(-1) <= to, from);
    assert.deepEqual(all, [...new Set(all)].sort());
    const listed = new Set(readAll(weekList, from));
    assert.deepEqual([...listed].sort(), all, from);
    // Outside the dates of the notebook, the nearest page, never an empty one
    assert.ok(weekList('').weeks.length && weekYearPage('').weeks.length, from);
  }
});

test('the last page of the list is full', () => {
  notebook('2026-01-05', '2026-12-31');
  const l = weekList('2026-12-28');
  assert.equal(l.weeks.length, LIST_LENGTH);
  assert.equal(l.weeks.at(-1), '2026-12-28');
  assert.equal(l.after, '');
});

test('a week belongs to the month of the day that numbers it', () => {
  newNotebook();
  assert.equal(weekMonth('2026-12-28'), '2026-12');
  state.wn = 'jan1';
  assert.equal(weekMonth('2026-12-28'), '2027-01');
  assert.equal(weekYearPage('').year, 2027);
  assert.equal(weekYearPage('').weeks[0], '2026-12-28');
});

test('the title of a week is never taken for a project or a list', () => {
  const x = newNotebook({ names: { B01: { t: 'À trier' }, 'W2026-12-28': { e: [] } } });
  x.items = [task(1, { place: 'B01' })];
  applyMove(x, { i: 1, p: 'W2026-12-28', q: '' }, Date.now() + 1000, () => true);
  assert.equal(x.items[0].place, 'B01');
});

test('a new notebook keeps the titles of the weeks to come only when it goes on from the old one', () => {
  Object.assign(actions, notebooksActions);
  const titles = how => {
    newNotebook({ names: { B01: { t: 'À trier' }, 'W2026-12-21': { e: [] }, 'W2027-01-04': { e: [] } } });
    actions.newbook({ t: 'Suite' }, state.book, how);
    return Object.keys(state.names).filter(k => k[0] == 'W');
  };
  assert.deepEqual(titles('K'), ['W2027-01-04']);
  assert.deepEqual(titles('E'), []);
  assert.deepEqual(titles('D'), ['W2026-12-21', 'W2027-01-04']);
});
