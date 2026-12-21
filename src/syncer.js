// Keeps this phone and the cloud in step. Works offline first: everything is saved on the phone,
// then sent when there's a connection. Pulls changes from other phones, and listens for live ones.
import { getApi, friendly } from './cloud.js';
import { db } from './db.js';
import { ensureIds, toRows, changedRows, markSent, applyRows, clearForTeam, latest } from './lib/sync.js';

const KEY = 'carenotes-cloud-v1';
const OVERLAP_MS = 2 * 60 * 1000; // pull a little before the last change, in case two phones saved at once

export function loadCloudState() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch { return {}; }
}
export function saveCloudState(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ }
}

/**
 * D: the app's data object. cs: cloud state ({ user, team, since, sent, loaded, media }).
 * onChange(): called when other phones' changes arrive. onStatus(text, kind): sync status for the screen.
 */
export function createSyncer({ D, cs, onChange, onStatus }) {
  let running = null, again = false, timer = 0, stopLive = null, every = 0;
  const refusedIds = new Set(); // rows the cloud said this person may not change
  cs.sent ||= {}; cs.media ||= {};
  const admin = () => ['manager', 'family'].includes(cs.team?.role);
  const save = () => saveCloudState(cs);

  async function uploadMedia(api) {
    for (const r of D.reports || []) {
      if (!r.media || cs.media[r.id]) continue;
      const m = await db.getNote(r.id).catch(() => null);
      if (!m) { cs.media[r.id] = 'none'; continue; }
      if (m.audioBlob && r.audioFile) await api.upload(cs.team.id, r.audioFile, m.audioBlob);
      if (m.videoBlob && r.videoFile) await api.upload(cs.team.id, r.videoFile, m.videoBlob);
      cs.media[r.id] = 'sent';
    }
  }

  async function once() {
    const api = await getApi();
    if (!api || !cs.team) return;
    if (!navigator.onLine) { onStatus('Offline. Saved on this phone, will send later.', 'wait'); return; }
    const team = cs.team.id;
    ensureIds(D);
    let changed = 0;
    if (!cs.loaded) {
      const rows = await api.pull(team, null);
      if (rows.length) {
        clearForTeam(D);
        changed += applyRows(D, rows);
        cs.sent = markSent({}, toRows(D, { includeSetup: true }));
      } else {
        cs.sent = {}; // empty team: this phone's data starts it off
      }
      cs.since = latest(rows, null);
      cs.loaded = true;
    } else {
      const from = cs.since ? new Date(new Date(cs.since).getTime() - OVERLAP_MS).toISOString() : null;
      const rows = await api.pull(team, from);
      const mine = new Set(changedRows(toRows(D, { includeSetup: admin() }), cs.sent).map((r) => r.id));
      const theirs = rows.filter((r) => !mine.has(r.id)); // a local edit not yet sent wins until it's sent
      changed += applyRows(D, theirs);
      markSent(cs.sent, toRows(D, { includeSetup: true }).filter((r) => theirs.some((t) => t.id === r.id)));
      cs.since = latest(rows, cs.since);
    }
    const out = changedRows(toRows(D, { includeSetup: admin() }), cs.sent);
    if (out.length) {
      const { sent, refused } = await api.push(team, out);
      for (const id of refused) refusedIds.add(id);
      markSent(cs.sent, out); // refused rows aren't retried forever; the next pull brings back the team's copy
      cs.since = latest(sent, cs.since);
      if (refused.length) { onStatus(`${refused.length} change${refused.length === 1 ? '' : 's'} not allowed for your role.`, 'warn'); save(); if (changed) onChange(); return; }
    }
    await uploadMedia(api);
    save();
    if (changed) onChange();
    onStatus(`Saved to the cloud · ${new Date().toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit', timeZone: 'Australia/Sydney' })}`, 'ok');
  }

  async function sync() {
    if (running) { again = true; return running; }
    running = (async () => {
      try { do { again = false; await once(); } while (again); } catch (e) { onStatus(friendly(e), 'warn'); } finally { running = null; }
    })();
    return running;
  }

  async function live() {
    const api = await getApi();
    if (!api?.subscribe || !cs.team || stopLive) return;
    stopLive = api.subscribe(cs.team.id, (row) => {
      if (!cs.loaded) return;
      const pending = new Set(changedRows(toRows(D, { includeSetup: admin() }), cs.sent).map((r) => r.id));
      if (pending.has(row.id)) return;
      if (applyRows(D, [row])) { markSent(cs.sent, toRows(D, { includeSetup: true }).filter((r) => r.id === row.id)); cs.since = latest([row], cs.since); save(); onChange(); }
    });
  }

  const onOnline = () => sync();
  const onVisible = () => { if (document.visibilityState === 'visible') sync(); };

  return {
    sync,
    /** Call after local changes; sends them shortly after (several quick changes go together). */
    soon() { clearTimeout(timer); timer = setTimeout(sync, 1500); },
    start() {
      addEventListener('online', onOnline);
      document.addEventListener('visibilitychange', onVisible);
      every = setInterval(sync, 60000);
      live();
      return sync();
    },
    stop() {
      removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(every); clearTimeout(timer);
      stopLive?.(); stopLive = null;
    },
    pending() { return changedRows(toRows(D, { includeSetup: admin() }), cs.sent).length; },
    /** Ids of one kind of item (e.g. 'incident') that haven't reached the cloud yet. */
    unsent(kind) {
      const rows = toRows(D).filter((r) => r.kind === kind);
      return [...new Set([...changedRows(rows, cs.sent).map((r) => r.id), ...rows.filter((r) => refusedIds.has(r.id)).map((r) => r.id)])];
    },
    /** True once this item is in the cloud. */
    isSent(id) {
      if (refusedIds.has(id)) return false;
      return !changedRows(toRows(D).filter((r) => r.id === id), cs.sent).length;
    },
  };
}
