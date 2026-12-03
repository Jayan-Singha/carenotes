// File and folder naming rules for shift notes.
// Every file for one shift shares a base name, for example:
//   Sam_2026-12-03_AM_Priya.wav  and  Sam_2026-12-03_AM_Priya.mp4

export const SHIFTS = ['AM', 'PM', 'Sleepover'];

export const LANGUAGES = ['English', 'Telugu', 'Punjabi', 'Hindi', 'Nepali', 'Fijian English'];

/** Keeps letters and digits only, so names are safe in any file system. */
export function safePart(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '')
    .slice(0, 40);
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

/** Base name shared by the voice note, video and text files of one shift. */
export function shiftBaseName({ client, date, shift, worker }) {
  if (!isIsoDate(date)) throw new Error(`Bad date: ${date}`);
  if (!SHIFTS.includes(shift)) throw new Error(`Bad shift: ${shift}`);
  const c = safePart(client);
  const w = safePart(worker);
  if (!c) throw new Error('Client name is empty');
  if (!w) throw new Error('Worker name is empty');
  return `${c}_${date}_${shift}_${w}`;
}

/** File extension for a recorded media type, e.g. "video/mp4;codecs=avc1" -> "mp4". */
export function extensionFor(mimeType) {
  const type = String(mimeType ?? '').split(';')[0].trim().toLowerCase();
  const map = {
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'text/plain': 'txt',
  };
  return map[type] ?? 'bin';
}

/** Monday (YYYY-MM-DD) of the week a date falls in. Weeks run Monday to Sunday. */
export function weekStart(date) {
  if (!isIsoDate(date)) throw new Error(`Bad date: ${date}`);
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Drive-style folder path for a shift: Client / Week of YYYY-MM-DD / base name. */
export function folderPath(note) {
  const base = shiftBaseName(note);
  return `${safePart(note.client)}/Week of ${weekStart(note.date)}/${base}`;
}

/** Today's date as YYYY-MM-DD in the device's own time zone. */
export function todayLocal(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
