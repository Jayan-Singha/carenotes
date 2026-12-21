// Who gets a lock-screen alert, and what it says. Shared by the alert function and the tests.
// The lock screen never shows health details (security plan, 1 Dec 2026): no names and nothing
// about what happened. People tap the alert and read the incident inside CareNotes.

/** Family and managers in the team get the alert, all at once. Never the person who reported it. */
export function alertRecipients(members = [], authorId = '') {
  const ids = members.filter((m) => (m.role === 'family' || m.role === 'manager') && m.user_id !== authorId).map((m) => m.user_id);
  return [...new Set(ids)];
}

/** Why this incident's alert can't be sent ('' when it can). Only its reporter can send it, and only once. */
export function refuseAlert(record, callerId, alreadySent = false) {
  if (!record) return 'not found';
  if (record.kind !== 'incident') return 'not an incident';
  if (record.deleted) return 'deleted';
  if (!callerId || record.created_by !== callerId) return 'only the person who reported it can send its alert';
  if (alreadySent) return 'already sent';
  return '';
}

/** The page phones open from an alert. Only web addresses are allowed. */
export function appLink(appUrl) {
  const url = new URL(String(appUrl));
  if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') throw new Error('The app address is not valid');
  url.hash = '';
  url.search = '';
  return url.href;
}

/**
 * The alert, in the declarative web push format: newer Safari shows it by itself, and the
 * app's service worker shows it everywhere else. Tapping it opens the incident.
 */
export function alertMessage({ appUrl, id, test = false }) {
  const base = appLink(appUrl);
  const notification = test
    ? { title: 'CareNotes test alert', body: 'Alerts work on this phone.', navigate: base, tag: 'carenotes-test' }
    : { title: 'New incident', body: 'A carer reported an incident. Open CareNotes to read it.', navigate: `${base}#inc=${encodeURIComponent(id)}`, tag: `inc-${id}`, requireInteraction: true };
  return { web_push: 8030, notification: { ...notification, lang: 'en-AU', dir: 'ltr', icon: new URL('icons/icon-192.png', base).href } };
}

/** Who the alerts are from, for push services: the app's own web address. */
export function contactFor(appUrl) {
  const url = new URL(String(appUrl));
  return url.protocol === 'https:' ? url.origin : 'https://github.com/Jayan-Singha/carenotes';
}
