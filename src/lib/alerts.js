// Who gets alerted, and when the day moves on. Pure functions: no screen, no storage, no network.
import { addDays } from './naming.js';

/**
 * Incidents to alert family and managers about: open ones that someone else reported and this phone
 * hasn't opened yet, newest first. `seen` maps incident id -> when it was opened on this phone.
 */
export function incidentsToAlert(incidents = [], { me = '', seen = {} } = {}) {
  return incidents
    .filter((i) => i && i.status === 'Open' && i.by !== me && !seen[i.id])
    .sort((a, b) => (b.at || 0) - (a.at || 0));
}

/**
 * Starts a new day on this phone: yesterday's schedule ticks are cleared and shifts end,
 * except a sleepover that was still on yesterday, which carries on past midnight.
 * Changes `D` in place. Returns true if it was a new day.
 */
export function rollShifts(D, today) {
  if (D.shiftDay === today) return false;
  const shift = D.shift || {}, type = D.shiftType || {};
  const keep = D.shiftDay === addDays(today, -1) ? Object.keys(shift).filter((c) => shift[c] === 'on' && type[c] === 'Sleepover') : [];
  D.shift = Object.fromEntries(keep.map((c) => [c, 'on']));
  D.shiftType = Object.fromEntries(keep.map((c) => [c, 'Sleepover']));
  D.done = {};
  D.shiftDay = today;
  return true;
}
