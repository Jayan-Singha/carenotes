import { test } from 'node:test';
import assert from 'node:assert/strict';
import { incidentsToAlert, rollShifts } from '../src/lib/alerts.js';

// Made-up people only.
const inc = (id, extra) => ({ id, kind: 'Fall', status: 'Open', by: 'Cal', at: 1000, ...extra });

test('family and managers are alerted about open incidents from carers, newest first', () => {
  const list = [inc('a', { at: 1000 }), inc('b', { at: 3000 }), inc('c', { at: 2000 })];
  assert.deepEqual(incidentsToAlert(list, { me: 'Fay' }).map((i) => i.id), ['b', 'c', 'a']);
});

test('no alert for handled incidents, your own, or ones opened on this phone', () => {
  const list = [inc('closed', { status: 'Closed' }), inc('mine', { by: 'Fay' }), inc('read'), inc('new')];
  assert.deepEqual(incidentsToAlert(list, { me: 'Fay', seen: { read: 123 } }).map((i) => i.id), ['new']);
});

test('an incident nobody has handled still alerts, however old', () => {
  assert.equal(incidentsToAlert([inc('old', { at: 1 })], { me: 'Mia' }).length, 1);
  assert.deepEqual(incidentsToAlert(undefined, { me: 'Mia' }), []);
});

test('a new day clears the schedule ticks and ends day shifts', () => {
  const D = { shiftDay: '2026-12-20', shift: { alex: 'on', sam: 'done' }, shiftType: { alex: 'PM', sam: 'AM' }, done: { alex: [0, 1] } };
  assert.equal(rollShifts(D, '2026-12-21'), true);
  assert.deepEqual(D, { shiftDay: '2026-12-21', shift: {}, shiftType: {}, done: {} });
});

test('a sleepover that started yesterday carries on past midnight', () => {
  const D = { shiftDay: '2026-12-20', shift: { alex: 'on' }, shiftType: { alex: 'Sleepover' }, done: { alex: [2] } };
  rollShifts(D, '2026-12-21');
  assert.deepEqual(D.shift, { alex: 'on' });
  assert.deepEqual(D.shiftType, { alex: 'Sleepover' });
  assert.deepEqual(D.done, {});
});

test('a sleepover left on for days does not carry on', () => {
  const D = { shiftDay: '2026-12-18', shift: { alex: 'on' }, shiftType: { alex: 'Sleepover' }, done: {} };
  rollShifts(D, '2026-12-21');
  assert.deepEqual(D.shift, {});
});

test('the same day changes nothing', () => {
  const D = { shiftDay: '2026-12-21', shift: { alex: 'on' }, shiftType: { alex: 'PM' }, done: { alex: [0] } };
  assert.equal(rollShifts(D, '2026-12-21'), false);
  assert.deepEqual(D.done, { alex: [0] });
});
