// Long-term trends for one person, worked out from quick logs (water, food, sleep, toilet, mood, seizures).
// Pure functions, so they run the same on a phone, in tests, or later on the server.
import { addDays, weekStart } from './naming.js';

const ATE = { None: 0, 'A little': 25, Half: 50, Most: 75, All: 100 };
const MOODS = { Upset: 1, Low: 2, Okay: 3, Good: 4, Great: 5 };

/** Mondays of the last `count` weeks, oldest first, ending with the week that holds `endDate`. */
export function weekList(endDate, count) {
  const last = weekStart(endDate);
  return Array.from({ length: count }, (_, i) => addDays(last, (i - count + 1) * 7));
}

/** Minutes between two 24-hour times; wraps past midnight (21:00 to 06:30 = 570). */
export function minutesBetween(from, to) {
  const m = (t) => { const [h, mm] = String(t).split(':').map(Number); return h * 60 + mm; };
  if (!from || !to) return null;
  const d = m(to) - m(from);
  return Number.isFinite(d) ? (d < 0 ? d + 1440 : d) : null;
}

/** Seconds in a seizure duration written as "1:40" or "90". */
export function durationSeconds(text) {
  const p = String(text ?? '').split(':').map(Number);
  if (p.some((n) => !Number.isFinite(n))) return 0;
  return p.length === 2 ? p[0] * 60 + p[1] : p[0] || 0;
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** What each trend measures. `week(logs)` turns one week's logs into one number (or null for no data). */
export const METRICS = {
  seizures: {
    label: 'Seizures', unit: 'a week', good: 'down', type: 'seizure',
    week: (ls) => ls.length,
  },
  water: {
    label: 'Water', unit: 'ml a day', good: 'up', type: 'water',
    week: (ls) => {
      const days = new Map();
      for (const l of ls) days.set(l.day, (days.get(l.day) || 0) + (parseInt(l.d?.amt, 10) || 0));
      return days.size ? Math.round(mean([...days.values()])) : null;
    },
  },
  meals: {
    label: 'Meals eaten', unit: '% of each meal', good: 'up', type: 'food',
    week: (ls) => { const v = ls.map((l) => ATE[l.d?.ate]).filter((x) => x != null); return v.length ? Math.round(mean(v)) : null; },
  },
  sleep: {
    label: 'Night sleep', unit: 'hours', good: 'up', type: 'sleep',
    week: (ls) => {
      const v = ls.filter((l) => l.d?.kind === 'Night').map((l) => minutesBetween(l.d.from, l.d.to)).filter((x) => x != null);
      return v.length ? Math.round(mean(v) / 6) / 10 : null;
    },
  },
  bowel: {
    label: 'Healthy bowel (type 3 to 4)', unit: '% of bowel motions', good: 'up', type: 'toilet',
    week: (ls) => {
      const v = ls.filter((l) => l.d?.kind === 'Bowel' && l.d?.bristol).map((l) => parseInt(l.d.bristol, 10));
      return v.length ? Math.round((v.filter((b) => b === 3 || b === 4).length / v.length) * 100) : null;
    },
  },
  mood: {
    label: 'Mood', unit: '1 upset to 5 great', good: 'up', type: 'mood',
    week: (ls) => { const v = ls.map((l) => MOODS[l.d?.mood]).filter(Boolean); return v.length ? Math.round(mean(v) * 10) / 10 : null; },
  },
};

/** One number per week for one metric: [{ week, value }], oldest first. */
export function weeklySeries(logs, client, metric, endDate, weeks) {
  const m = METRICS[metric];
  const list = weekList(endDate, weeks);
  const first = list[0];
  const end = addDays(list[list.length - 1], 6);
  const by = new Map(list.map((w) => [w, []]));
  for (const l of logs) {
    if (l.c !== client || l.type !== m.type || l.day < first || l.day > end) continue;
    by.get(weekStart(l.day))?.push(l);
  }
  return list.map((w) => ({ week: w, value: m.week(by.get(w)) }));
}

/** Compare the newer half of a series with the older half. */
export function compareHalves(series) {
  const vals = (part) => part.map((p) => p.value).filter((v) => v != null);
  const half = Math.floor(series.length / 2);
  const before = mean(vals(series.slice(0, half)));
  const after = mean(vals(series.slice(half)));
  if (before == null || after == null) return { before, after, change: null, direction: 'flat' };
  const change = before === 0 ? (after === 0 ? 0 : 100) : Math.round(((after - before) / Math.abs(before)) * 100);
  return { before, after, change, direction: Math.abs(change) < 5 ? 'flat' : change > 0 ? 'up' : 'down' };
}

/** Plain-English line, e.g. "Down 40% on the weeks before. Good." */
export function trendSentence(metric, cmp) {
  if (cmp.change == null) return 'Not enough logs yet.';
  if (cmp.direction === 'flat') return 'About the same as the weeks before.';
  const better = cmp.direction === METRICS[metric].good;
  return `${cmp.direction === 'up' ? 'Up' : 'Down'} ${Math.abs(cmp.change)}% on the weeks before.${better ? ' Good.' : ' Worth a look.'}`;
}

/** Small seeded random numbers, so the sample history is the same on every phone. */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Made-up history so the trends screen has something to show before real data exists.
 * Every log is marked sample: true. Covers `weeks` weeks that end the day before `beforeDate`.
 */
export function sampleHistory(client, beforeDate, weeks = 26, seed = 7) {
  const r = rng(seed);
  const pick = (xs) => xs[Math.floor(r() * xs.length)];
  const workers = ['Priya', 'Tom', 'Gurpreet', 'Sita'];
  const days = weeks * 7;
  const out = [];
  for (let i = days; i >= 1; i -= 1) {
    const day = addDays(beforeDate, -i);
    const p = 1 - i / days; // 0 = oldest, 1 = newest: things slowly get better
    const by = pick(workers);
    const add = (type, t, d) => out.push({ c: client, type, t, day, by, d, sample: true });
    for (let k = 0; k < 3 + Math.floor(r() * 3); k += 1) add('water', `${String(8 + k * 3).padStart(2, '0')}:00`, { amt: pick(['200 ml', '250 ml', '300 ml']), drink: pick(['Water', 'Water', 'Juice', 'Milk']) });
    for (const meal of ['Breakfast', 'Dinner']) add('food', meal === 'Breakfast' ? '07:30' : '17:30', { meal, ate: r() < 0.45 + p * 0.35 ? pick(['Most', 'All']) : pick(['A little', 'Half', 'Most']), texture: 'Soft' });
    const sleepMin = 540 + Math.round((r() - 0.5) * 90 + p * 25);
    const from = `${20 + (r() < 0.5 ? 0 : 1)}:${pick(['00', '15', '30'])}`;
    const [fh, fm] = from.split(':').map(Number);
    const end = (fh * 60 + fm + sleepMin) % 1440;
    add('sleep', '07:00', { kind: 'Night', from, to: `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`, q: pick(['Okay', 'Good', 'Good', 'Restless']) });
    if (r() < 0.6) add('toilet', '09:00', { kind: 'Bowel', bristol: r() < 0.55 + p * 0.3 ? pick(['3 Cracked', '4 Smooth']) : pick(['1 Hard lumps', '2 Lumpy', '5 Soft blobs', '6 Mushy']), size: 'Medium' });
    add('mood', '15:00', { mood: r() < 0.5 + p * 0.25 ? pick(['Good', 'Great']) : pick(['Upset', 'Low', 'Okay', 'Okay']) });
    if (r() < 0.22 - p * 0.14) add('seizure', '16:00', { dur: `${1 + Math.floor(r() * 2)}:${String(Math.floor(r() * 60)).padStart(2, '0')}`, type: pick(['Tonic-clonic', 'Absence', 'Focal']), rescue: 'No' });
  }
  return out;
}
