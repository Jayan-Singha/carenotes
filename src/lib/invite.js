// Invite codes. An invite only works with its code, which the inviter sends with the app link
// (...#join=K7PM2QXA). Pure helpers, so they can be unit tested.

/** Tidies a typed or linked code: capitals, no spaces or dashes. '' if it can't be a code. */
export function cleanCode(text) {
  const c = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{6,12}$/.test(c) ? c : '';
}

/** Easier to read out and type: K7PM-2QXA. */
export function showCode(code) {
  const c = cleanCode(code);
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}

/** The code in an invite link: ...#join=K7PM2QXA. */
export function codeFromLink(link) {
  const m = /[#&]join=([^&]+)/.exec(String(link || ''));
  if (!m) return '';
  try { return cleanCode(decodeURIComponent(m[1])); } catch { return ''; }
}

/** The message the inviter sends. */
export function inviteMessage({ name, team, email, link, code }) {
  return `Hi ${name}, you're invited to ${team} on CareNotes. Open this link and create an account with ${email}: ${link}#join=${cleanCode(code)} (invite code ${showCode(code)})`;
}
