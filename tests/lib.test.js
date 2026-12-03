import { test } from 'node:test';
import assert from 'node:assert/strict';

import { shiftBaseName, safePart, isIsoDate, extensionFor, weekStart, addDays, folderPath } from '../src/lib/naming.js';
import { encodeWav, downsample, mergeChunks, wavDuration } from '../src/lib/wav.js';
import { toCsv, csvCell } from '../src/lib/csv.js';
import { missingItems, answerText, isAlert } from '../src/lib/checklist.js';
import { weeklyCheck, toMinutes, wordCount } from '../src/lib/checks.js';

const fullChecklist = {
  meals: { value: 'Eaten' },
  meds: { value: 'Given as charted' },
  activities: { value: 'Done' },
  seizures: { value: 'None' },
  incidents: { value: 'None' },
};

const goodNote = (over = {}) => ({
  id: Math.random().toString(36).slice(2),
  client: 'Sam',
  worker: 'Priya',
  date: '2026-11-30',
  shift: 'AM',
  start: '07:00',
  end: '15:00',
  checklist: fullChecklist,
  englishNote: 'Sam had porridge and juice for breakfast. Morning medicines given at 8. We walked to the park and fed the ducks. Sam was calm and happy all morning.',
  audioFile: 'Sam_2026-11-30_AM_Priya.wav',
  videoFile: 'Sam_2026-11-30_AM_Priya.mp4',
  confirmed: true,
  unclear: '',
  ...over,
});

test('base name matches the brief pattern', () => {
  assert.equal(shiftBaseName({ client: 'Sam', date: '2026-12-03', shift: 'AM', worker: 'Priya' }), 'Sam_2026-12-03_AM_Priya');
});

test('base name strips spaces, accents and symbols', () => {
  assert.equal(safePart('Ana María O’Neil'), 'AnaMariaONeil');
  assert.equal(shiftBaseName({ client: 'Sam B', date: '2026-12-03', shift: 'Sleepover', worker: 'Jo-Ann' }), 'SamB_2026-12-03_Sleepover_JoAnn');
});

test('base name rejects bad input', () => {
  assert.throws(() => shiftBaseName({ client: 'Sam', date: '2026-02-30', shift: 'AM', worker: 'P' }));
  assert.throws(() => shiftBaseName({ client: 'Sam', date: '2026-12-03', shift: 'Night', worker: 'P' }));
  assert.throws(() => shiftBaseName({ client: 'Sam', date: '2026-12-03', shift: 'AM', worker: '  ' }));
});

test('date helpers', () => {
  assert.ok(isIsoDate('2026-12-03'));
  assert.ok(!isIsoDate('3/12/2026'));
  assert.equal(weekStart('2026-12-03'), '2026-11-30'); // Thursday -> Monday
  assert.equal(weekStart('2026-12-06'), '2026-11-30'); // Sunday -> Monday
  assert.equal(weekStart('2026-11-30'), '2026-11-30');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(folderPath({ client: 'Sam', date: '2026-12-03', shift: 'PM', worker: 'Arjun' }), 'Sam/Week of 2026-11-30/Sam_2026-12-03_PM_Arjun');
});

test('extensions for recorded media', () => {
  assert.equal(extensionFor('video/mp4;codecs=avc1'), 'mp4');
  assert.equal(extensionFor('video/webm;codecs=vp9,opus'), 'webm');
  assert.equal(extensionFor('audio/wav'), 'wav');
  assert.equal(extensionFor('x/unknown'), 'bin');
});

test('WAV header and length are correct', () => {
  const samples = new Float32Array(16000).fill(0.5);
  const buf = encodeWav(samples, 16000);
  const v = new DataView(buf);
  const str = (o, n) => String.fromCharCode(...new Uint8Array(buf, o, n));
  assert.equal(str(0, 4), 'RIFF');
  assert.equal(str(8, 4), 'WAVE');
  assert.equal(v.getUint16(20, true), 1); // PCM
  assert.equal(v.getUint16(22, true), 1); // mono
  assert.equal(v.getUint32(24, true), 16000);
  assert.equal(v.getUint16(34, true), 16);
  assert.equal(buf.byteLength, 44 + 32000);
  assert.equal(wavDuration(buf), 1);
  assert.equal(v.getInt16(44, true), Math.floor(0.5 * 0x7fff));
});

test('WAV clips loud samples', () => {
  const v = new DataView(encodeWav(new Float32Array([2, -2]), 8000));
  assert.equal(v.getInt16(44, true), 0x7fff);
  assert.equal(v.getInt16(46, true), -0x8000);
});

test('downsample and merge', () => {
  const merged = mergeChunks([new Float32Array([1, 1]), new Float32Array([3, 3])]);
  assert.deepEqual([...merged], [1, 1, 3, 3]);
  assert.deepEqual([...downsample(merged, 4, 2)], [1, 3]);
  assert.equal(downsample(new Float32Array(48000), 48000).length, 16000);
  assert.throws(() => downsample(merged, 8000, 16000));
});

test('CSV escapes commas, quotes, new lines and formulas', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell(true), 'Yes');
  const csv = toCsv([{ a: 1, b: 'x\ny' }], [['a', 'A'], ['b', 'B']]);
  assert.equal(csv, 'A,B\r\n1,"x\ny"\r\n');
});

test('checklist needs every answer and details where asked', () => {
  assert.deepEqual(missingItems(fullChecklist), []);
  assert.deepEqual(missingItems({}), ['meals', 'meds', 'activities', 'seizures', 'incidents']);
  assert.deepEqual(missingItems({ ...fullChecklist, seizures: { value: 'Yes' } }), ['seizures']);
  assert.deepEqual(missingItems({ ...fullChecklist, seizures: { value: 'Yes', details: '1 min at 3 pm' } }), []);
  assert.equal(answerText({ value: 'Yes', details: '1 min' }), 'Yes: 1 min');
  assert.ok(isAlert('seizures', { value: 'Yes' }));
  assert.ok(!isAlert('meals', { value: 'Refused' }));
});

test('time and word helpers', () => {
  assert.equal(toMinutes('07:30'), 450);
  assert.equal(toMinutes('24:00'), null);
  assert.equal(wordCount('  two   words '), 2);
});

test('a full, clean week has no issues', () => {
  const notes = [
    goodNote({ date: '2026-11-30', shift: 'AM' }),
    goodNote({ date: '2026-11-30', shift: 'PM', start: '15:00', end: '21:00' }),
    goodNote({ date: '2026-12-01', shift: 'Sleepover', start: '21:00', end: '07:00' }),
    goodNote({ date: '2026-12-02', shift: 'AM' }),
    goodNote({ date: '2026-12-02', shift: 'PM', start: '15:00', end: '21:00' }),
    goodNote({ date: '2026-12-08', shift: 'AM' }), // next week, ignored
  ];
  const r = weeklyCheck(notes, '2026-12-03', { client: 'Sam' });
  assert.equal(r.monday, '2026-11-30');
  assert.equal(r.notes.length, 5);
  assert.deepEqual(r.issues, []);
});

test('weekly check finds each kind of problem', () => {
  const notes = [
    goodNote({ englishNote: '' }),
    goodNote({ date: '2026-12-01', englishNote: 'All good.', confirmed: false, unclear: 'medicine name' }),
    goodNote({ date: '2026-12-02', audioFile: '', videoFile: '', checklist: { meals: { value: 'Eaten' } } }),
    goodNote({ date: '2026-12-02', shift: 'PM', start: '14:00', end: '21:00', worker: 'Arjun' }), // overlaps AM 07-15
    goodNote({ date: '2026-12-03', shift: 'Sleepover', start: '21:00', end: '07:00' }),
    goodNote({ date: '2026-12-04', shift: 'AM', start: '06:00', end: '14:00', worker: 'Maya' }), // overlaps sleepover ending 07:00
  ];
  const types = weeklyCheck(notes, '2026-11-30', { client: 'Sam' }).issues.map((i) => i.type);
  for (const t of ['missing', 'blank', 'vague', 'not-confirmed', 'unclear', 'no-audio', 'no-video', 'checklist', 'overlap']) {
    assert.ok(types.includes(t), `expected a "${t}" issue`);
  }
  assert.equal(types.filter((t) => t === 'overlap').length, 2);
  assert.equal(types.filter((t) => t === 'missing').length, 1); // only PM is short (1 of 2)
});

test('handover at the same minute is not an overlap', () => {
  const notes = [
    goodNote({ shift: 'AM', start: '07:00', end: '15:00' }),
    goodNote({ shift: 'PM', start: '15:00', end: '21:00' }),
  ];
  const types = weeklyCheck(notes, '2026-11-30').issues.map((i) => i.type);
  assert.ok(!types.includes('overlap'));
});
