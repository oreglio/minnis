import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, addMonths, isRealDate, mondayOf, periodEnd, shiftTime } from '../src/lib/dates.js';
import { shortDate, weekLabel } from '../src/state/date-labels.js';
import { setLanguage } from '../src/i18n/language.js';
import { newNotebook } from './state.js';

test('un jour de plus passe le mois, l’année et le changement d’heure', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-10-26', -2), '2026-10-24');
});

test('la semaine commence le lundi', () => {
  assert.equal(mondayOf('2026-12-28'), '2026-12-28');
  assert.equal(mondayOf('2027-01-03'), '2026-12-28');
});

test('le numéro de semaine suit le calendrier ISO', () => {
  newNotebook();
  assert.equal(weekLabel('2027-01-03'), 'S53');
  assert.equal(weekLabel('2027-01-04'), 'S01');
  setLanguage('en');
  assert.equal(weekLabel('2027-01-04'), 'W01');
});

test('un mois de plus reste dans le mois visé', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(periodEnd('2027-01-31', 3), '2027-04-29');
});

test('une date abîmée est refusée', () => {
  assert.ok(isRealDate('2026-12-30'));
  for (const bad of ['2026-02-30', '2026-1-1', '', undefined]) assert.ok(!isRealDate(bad), String(bad));
});

test('le mois n’est écrit que s’il n’est pas celui d’aujourd’hui', () => {
  newNotebook();
  assert.equal(shortDate('2026-12-31'), 'jeu. 31');
  assert.equal(shortDate('2027-01-01'), 'ven. 1 janvier');
});

test('five minutes earlier or later crosses the hour, but not the day', () => {
  assert.equal(shiftTime('09:00', -5), '08:55');
  assert.equal(shiftTime('09:55', 5), '10:00');
  assert.equal(shiftTime('09:07', 5), '09:12');
  assert.equal(shiftTime('00:00', -5), '00:00');
  assert.equal(shiftTime('23:55', 5), '23:55');
});
