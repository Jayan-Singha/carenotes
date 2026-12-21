// Lock-screen alerts on this phone (web push). Small pure helpers, so they can be unit tested.

/** Bytes from the cloud's public key (base64url text). */
export function b64urlToBytes(text) {
  const s = String(text).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(s + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

/**
 * What this phone can do: 'ok' (alerts can be turned on), 'install' (iPhone: add CareNotes to the
 * Home Screen first), 'blocked' (notifications are switched off for CareNotes) or 'no' (this browser can't).
 */
export function pushSupport({ hasSW, hasPush, hasNotification, permission, ios, standalone }) {
  if (!hasSW) return 'no';
  if (ios && !standalone) return 'install';
  if (!hasPush || !hasNotification) return 'no';
  if (permission === 'denied') return 'blocked';
  return 'ok';
}

/** What the cloud keeps about this phone's subscription. */
export function subRow(sub, appUrl) {
  const j = typeof sub.toJSON === 'function' ? sub.toJSON() : sub;
  return { endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, app_url: appUrl };
}

/** True when the phone's subscription was made with this key (or we can't tell). */
export function sameKey(sub, key) {
  const k = sub?.options?.applicationServerKey;
  if (!k) return true;
  const a = new Uint8Array(k), b = new Uint8Array(key);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** The incident an alert link points at: ...#inc=<id>. */
export function incFromLink(link) {
  const m = /[#&]inc=([^&]+)/.exec(String(link || ''));
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}

/** Incidents waiting to have their lock-screen alert sent. Alerts older than a day aren't worth sending. */
export function alertsDue(queue = [], now = Date.now()) {
  return queue.filter((q) => q && q.id && now - (q.at || 0) < 24 * 3600 * 1000);
}
