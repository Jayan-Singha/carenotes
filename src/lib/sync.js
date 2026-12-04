// Turns the app's data into cloud rows and back. Pure functions: no network, no storage.
// One cloud row per note, quick log, incident, care plan entry or shift report (see supabase/setup.sql).

/** App collection -> cloud kind. */
export const KINDS = { logs: 'log', notes: 'note', incidents: 'incident', plan: 'plan', reports: 'report' };
const COLL = Object.fromEntries(Object.entries(KINDS).map(([c, k]) => [k, c]));

/** Team-wide setup shared as one row: people we support, schedules, medicines, goals. */
export const SETUP_KEYS = ['clients', 'sched', 'meds', 'goals'];
export const SETUP_ID = 'setup';

let counter = 0;
export function newId(prefix = 'r') {
  const rand = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  counter += 1;
  return `${prefix}-${rand.replace(/-/g, '').slice(0, 20)}${counter.toString(36)}`;
}

/** Give every item an id (quick logs were made without one). Returns how many were added. */
export function ensureIds(D) {
  let n = 0;
  for (const coll of Object.keys(KINDS)) {
    for (const item of D[coll] || []) if (!item.id) { item.id = newId(KINDS[coll][0]); n += 1; }
  }
  return n;
}

/** Stable text for an object (key order doesn't matter), used to spot changes. */
export function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().filter((k) => value[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  return JSON.stringify(value ?? null);
}

/** Short hash of a string (FNV-1a), enough to tell if a row changed. */
export function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

const isDay = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);

/** Every syncable item as a cloud row: { id, kind, client, day, data }. Sample-only items are skipped. */
export function toRows(D, { includeSetup = false } = {}) {
  const rows = [];
  for (const [coll, kind] of Object.entries(KINDS)) {
    for (const item of D[coll] || []) {
      if (item.sample) continue;
      rows.push({ id: item.id, kind, client: item.client ?? item.c ?? null, day: isDay(item.day), data: item });
    }
  }
  for (const t of D.deleted || []) {
    if (t?.id && KINDS[Object.keys(KINDS).find((c) => KINDS[c] === t.kind)]) rows.push({ id: t.id, kind: t.kind, client: null, day: null, data: { id: t.id, deleted: true }, deleted: true });
  }
  if (includeSetup) rows.push({ id: SETUP_ID, kind: 'setup', client: null, day: null, data: Object.fromEntries(SETUP_KEYS.map((k) => [k, D[k]])) });
  return rows;
}

/** Rows that are new or changed since they were last sent. `sent` maps id -> hash. */
export function changedRows(rows, sent = {}) {
  return rows.filter((r) => sent[r.id] !== hash(stable(r.data)));
}

/** Remember what was sent (or received), so it isn't sent again. */
export function markSent(sent, rows) {
  for (const r of rows) sent[r.id] = hash(stable(r.data));
  return sent;
}

/**
 * Put rows from the cloud into the app's data. Newer cloud rows replace local items with the same id;
 * rows flagged deleted are removed. Returns how many items changed.
 */
export function applyRows(D, rows) {
  let n = 0;
  for (const r of rows) {
    if (r.kind === 'setup') {
      if (r.deleted) continue;
      for (const k of SETUP_KEYS) if (r.data?.[k] !== undefined) D[k] = r.data[k];
      n += 1;
      continue;
    }
    const coll = COLL[r.kind];
    if (!coll) continue;
    const list = D[coll] || (D[coll] = []);
    const i = list.findIndex((x) => x.id === r.id);
    if (r.deleted) { if (i >= 0) { list.splice(i, 1); n += 1; } continue; }
    const item = { ...r.data, id: r.id };
    if (i >= 0) {
      if (stable(list[i]) === stable(item)) continue;
      list[i] = item;
    } else if (coll === 'logs') list.push(item);
    else list.unshift(item);
    n += 1;
  }
  return n;
}

/** Empty the collections before taking a team's data from the cloud for the first time. */
export function clearForTeam(D) {
  for (const coll of Object.keys(KINDS)) D[coll] = [];
}

/** Latest updated_at in a set of rows (the point to pull from next time). */
export function latest(rows, since = null) {
  return rows.reduce((m, r) => (r.updated_at && (!m || r.updated_at > m) ? r.updated_at : m), since);
}
