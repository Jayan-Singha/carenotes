// Weekly quality check: finds missing, blank, vague or overlapping shift notes
// and writes plain feedback a worker can act on.

import { addDays, weekStart } from './naming.js';
import { CHECKLIST, missingItems } from './checklist.js';

export const DEFAULT_EXPECTED = { AM: 2, PM: 2, Sleepover: 1 };
export const DEFAULT_MIN_WORDS = 20;

export function wordCount(text) {
  return String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
}

/** Minutes from "HH:MM", or null when the time is missing or invalid. */
export function toMinutes(hhmm) {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm ?? '');
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** A shift as [start, end) in minutes from the Monday of its week. Overnight shifts end the next day. */
export function shiftInterval(note, monday) {
  const start = toMinutes(note.start);
  let end = toMinutes(note.end);
  if (start === null || end === null) return null;
  if (end <= start) end += 24 * 60;
  const dayIndex = Math.round((Date.parse(`${note.date}T00:00:00Z`) - Date.parse(`${monday}T00:00:00Z`)) / 86400000);
  const base = dayIndex * 24 * 60;
  return [base + start, base + end];
}

export function notesInWeek(notes, monday) {
  const sunday = addDays(monday, 6);
  return notes
    .filter((n) => n.date >= monday && n.date <= sunday)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

/**
 * Checks one week of notes.
 * Returns { monday, notes, issues, summary } where each issue is
 * { type, level: 'fix' | 'check', noteId?, worker?, message, feedback }.
 */
export function weeklyCheck(allNotes, anyDateInWeek, options = {}) {
  const expected = options.expected ?? DEFAULT_EXPECTED;
  const minWords = options.minWords ?? DEFAULT_MIN_WORDS;
  const client = options.client || 'the client';
  const monday = weekStart(anyDateInWeek);
  const notes = notesInWeek(allNotes, monday);
  const issues = [];
  const label = (n) => `${n.date} ${n.shift} (${n.worker})`;

  // Missing shifts, by type.
  for (const [shift, count] of Object.entries(expected)) {
    const have = notes.filter((n) => n.shift === shift).length;
    if (have < count) {
      issues.push({
        type: 'missing',
        level: 'fix',
        message: `${count - have} ${shift} shift note${count - have > 1 ? 's' : ''} missing (have ${have} of ${count}).`,
        feedback: `Please check the roster and add any ${shift} notes not yet sent.`,
      });
    }
  }

  for (const n of notes) {
    const text = String(n.englishNote ?? '').trim();
    const base = { noteId: n.id, worker: n.worker };
    if (!text) {
      issues.push({ ...base, type: 'blank', level: 'fix', message: `${label(n)}: English note is blank.`, feedback: 'Please add the English note and read it back before saving.' });
    } else if (wordCount(text) < minWords) {
      issues.push({ ...base, type: 'vague', level: 'check', message: `${label(n)}: note is short (${wordCount(text)} words).`, feedback: `Please say more: what was eaten, which medicines were given and when, what ${client} did, and how ${client} seemed.` });
    }
    const missing = missingItems(n.checklist);
    if (missing.length) {
      const names = missing.map((k) => CHECKLIST.find((i) => i.key === k)?.label ?? k).join(', ');
      issues.push({ ...base, type: 'checklist', level: 'fix', message: `${label(n)}: checklist not complete (${names}).`, feedback: `Please answer: ${names}.` });
    }
    if (!n.audioFile) issues.push({ ...base, type: 'no-audio', level: 'fix', message: `${label(n)}: no voice note.`, feedback: 'Please record the voice note at the end of every shift.' });
    if (!n.videoFile) issues.push({ ...base, type: 'no-video', level: 'fix', message: `${label(n)}: no ID video.`, feedback: 'Please record the short selfie video at the end of every shift.' });
    if (!n.confirmed) issues.push({ ...base, type: 'not-confirmed', level: 'fix', message: `${label(n)}: worker has not confirmed the English note.`, feedback: 'Please read the English note and confirm it matches what you said.' });
    if (String(n.unclear ?? '').trim()) issues.push({ ...base, type: 'unclear', level: 'check', message: `${label(n)}: unclear parts flagged: "${String(n.unclear).trim()}".`, feedback: 'A supervisor will check the unclear parts with you.' });
  }

  // Overlapping shifts (also across midnight).
  const spans = notes.map((n) => ({ n, span: shiftInterval(n, monday) })).filter((x) => x.span);
  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      const a = spans[i];
      const b = spans[j];
      if (a.span[0] < b.span[1] && b.span[0] < a.span[1]) {
        issues.push({
          type: 'overlap',
          level: 'check',
          noteId: b.n.id,
          message: `${label(a.n)} overlaps ${label(b.n)}.`,
          feedback: 'Please check the start and end times are right.',
        });
      }
    }
  }

  const fix = issues.filter((x) => x.level === 'fix').length;
  return {
    monday,
    sunday: addDays(monday, 6),
    notes,
    issues,
    summary: { notes: notes.length, fix, check: issues.length - fix },
  };
}
