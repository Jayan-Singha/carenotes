import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekList, minutesBetween, durationSeconds, weeklySeries, compareHalves, trendSentence, sampleHistory } from '../src/lib/trends.js';

test('weekList gives Mondays, oldest first', () => {
  assert.deepEqual(weekList('2026-12-04', 3), ['2026-11-16', '2026-11-23', '2026-11-30']);
});

test('minutesBetween wraps past midnight', () => {
  assert.equal(minutesBetween('21:00', '06:30'), 570);
  assert.equal(minutesBetween('13:00', '13:45'), 45);
  assert.equal(minutesBetween('', '06:00'), null);
});

test('durationSeconds reads m:ss', () => {
  assert.equal(durationSeconds('1:40'), 100);
  assert.equal(durationSeconds('90'), 90);
  assert.equal(durationSeconds('x'), 0);
});

test('weeklySeries counts seizures and averages water per day', () => {
  const logs = [
    { c: 'sam', type: 'seizure', day: '2026-12-01', d: {} },
    { c: 'sam', type: 'seizure', day: '2026-12-03', d: {} },
    { c: 'rosa', type: 'seizure', day: '2026-12-03', d: {} },
    { c: 'sam', type: 'water', day: '2026-12-01', d: { amt: '250 ml' } },
    { c: 'sam', type: 'water', day: '2026-12-01', d: { amt: '250 ml' } },
    { c: 'sam', type: 'water', day: '2026-12-02', d: { amt: '1000 ml' } },
  ];
  assert.deepEqual(weeklySeries(logs, 'sam', 'seizures', '2026-12-04', 2).map((p) => p.value), [0, 2]);
  assert.deepEqual(weeklySeries(logs, 'sam', 'water', '2026-12-04', 2).map((p) => p.value), [null, 750]);
});

test('compareHalves and trendSentence say which way it went', () => {
  const s = [4, 4, 2, 2].map((value, i) => ({ week: String(i), value }));
  const c = compareHalves(s);
  assert.equal(c.change, -50);
  assert.equal(trendSentence('seizures', c), 'Down 50% on the weeks before. Good.');
  assert.equal(trendSentence('water', compareHalves([{ value: null }, { value: 5 }])), 'Not enough logs yet.');
});

test('sampleHistory is repeatable, marked as sample, and ends before the given day', () => {
  const a = sampleHistory('sam', '2026-12-01', 4);
  const b = sampleHistory('sam', '2026-12-01', 4);
  assert.deepEqual(a, b);
  assert.ok(a.length > 100);
  assert.ok(a.every((l) => l.sample && l.day < '2026-12-01' && l.day >= '2026-11-03'));
});
