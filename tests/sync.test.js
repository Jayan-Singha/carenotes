import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureIds, toRows, changedRows, markSent, applyRows, clearForTeam, latest, stable } from '../src/lib/sync.js';

const sample = () => ({
  clients: [{ id: 'sam', first: 'Sam' }], sched: {}, meds: {}, goals: {},
  logs: [{ c: 'sam', type: 'water', day: '2026-12-04', d: { amt: '250 ml' } }],
  notes: [{ id: 'n1', client: 'sam', day: '2026-12-04', text: 'Good shift' }],
  incidents: [], plan: [{ id: 'p1', client: 'sam', title: 'Seizure plan' }], reports: [],
});

test('ensureIds gives quick logs ids, once', () => {
  const D = sample();
  assert.equal(ensureIds(D), 1);
  assert.ok(D.logs[0].id.startsWith('l-'));
  assert.equal(ensureIds(D), 0);
});

test('toRows makes one row per item, with client and day', () => {
  const D = sample(); ensureIds(D);
  const rows = toRows(D);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.find((r) => r.kind === 'log').client, 'sam');
  assert.equal(rows.find((r) => r.id === 'n1').day, '2026-12-04');
  assert.equal(rows.find((r) => r.id === 'p1').day, null);
  assert.equal(toRows(D, { includeSetup: true }).filter((r) => r.kind === 'setup').length, 1);
});

test('sample-only items are never sent to the cloud', () => {
  const D = sample(); D.logs.push({ id: 'h1', c: 'sam', type: 'mood', sample: true });
  assert.ok(!toRows(D).some((r) => r.id === 'h1'));
});

test('changedRows sends only new or edited items', () => {
  const D = sample(); ensureIds(D);
  const sent = markSent({}, toRows(D));
  assert.equal(changedRows(toRows(D), sent).length, 0);
  D.notes[0].text = 'Good shift, swam 10 m';
  D.incidents.push({ id: 'i1', client: 'sam', day: '2026-12-04', what: 'Graze' });
  assert.deepEqual(changedRows(toRows(D), sent).map((r) => r.id).sort(), ['i1', 'n1']);
});

test('stable ignores key order', () => {
  assert.equal(stable({ a: 1, b: [1, { c: 2, d: 3 }] }), stable({ b: [1, { d: 3, c: 2 }], a: 1 }));
});

test('applyRows adds, replaces and removes', () => {
  const D = sample();
  const n = applyRows(D, [
    { id: 'n2', kind: 'note', data: { client: 'sam', text: 'From another phone' } },
    { id: 'n1', kind: 'note', data: { id: 'n1', client: 'sam', text: 'Edited elsewhere' } },
    { id: 'p1', kind: 'plan', deleted: true, data: {} },
    { id: 'setup', kind: 'setup', data: { clients: [{ id: 'kush', first: 'Kush' }] } },
  ]);
  assert.equal(n, 4);
  assert.equal(D.notes[0].id, 'n2');
  assert.equal(D.notes.find((x) => x.id === 'n1').text, 'Edited elsewhere');
  assert.equal(D.plan.length, 0);
  assert.equal(D.clients[0].id, 'kush');
  assert.equal(applyRows(D, [{ id: 'n2', kind: 'note', data: { client: 'sam', text: 'From another phone' } }]), 0);
});

test('clearForTeam and latest', () => {
  const D = sample(); clearForTeam(D);
  assert.equal(D.notes.length + D.logs.length + D.plan.length, 0);
  assert.equal(latest([{ updated_at: '2026-12-04T01:00:00Z' }, { updated_at: '2026-12-04T03:00:00Z' }], null), '2026-12-04T03:00:00Z');
  assert.equal(latest([], 'x'), 'x');
});

test('removed items go to the cloud as deleted rows', () => {
  const D = sample(); D.deleted = [{ id: 'n9', kind: 'note' }, { id: 'bad', kind: 'nope' }];
  const r = toRows(D).filter((x) => x.deleted);
  assert.deepEqual(r.map((x) => x.id), ['n9']);
  assert.equal(r[0].kind, 'note');
});
