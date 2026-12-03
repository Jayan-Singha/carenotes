// CSV export with the same columns as the shift-notes Google Sheet (one row per shift).

export const COLUMNS = [
  ['date', 'Date'],
  ['shift', 'Shift'],
  ['start', 'Start'],
  ['end', 'End'],
  ['worker', 'Worker'],
  ['language', 'Language'],
  ['meals', 'Meals'],
  ['meds', 'Medication'],
  ['activities', 'Activities'],
  ['seizures', 'Seizures'],
  ['incidents', 'Incidents'],
  ['englishNote', 'English note'],
  ['unclear', 'Unclear parts'],
  ['confirmed', 'Worker confirmed'],
  ['audioFile', 'Voice note file'],
  ['videoFile', 'Video file'],
  ['savedAt', 'Saved at'],
];

export function csvCell(value) {
  if (value === null || value === undefined) return '';
  let s = typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
  // Stop spreadsheet apps from running cell text as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows, columns = COLUMNS) {
  const head = columns.map(([, label]) => csvCell(label)).join(',');
  const body = rows.map((r) => columns.map(([key]) => csvCell(r[key])).join(','));
  return [head, ...body].join('\r\n') + '\r\n';
}
