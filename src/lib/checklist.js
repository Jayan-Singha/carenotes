// Mandatory items a worker answers at the end of every shift.
// PLACEHOLDER LIST: the exact items still need to be confirmed with the family.
// Change them here and the form, checks and exports all follow.

export const CHECKLIST = [
  { key: 'meals', label: 'Meals', options: ['Eaten', 'Partly eaten', 'Refused', 'Not due'] },
  { key: 'meds', label: 'Medication', options: ['Given as charted', 'Missed or refused', 'Not due'], detailsWhen: ['Missed or refused'] },
  { key: 'activities', label: 'Activities', options: ['Done', 'Not done'] },
  { key: 'seizures', label: 'Seizures', options: ['None', 'Yes'], detailsWhen: ['Yes'], alertWhen: ['Yes'] },
  { key: 'incidents', label: 'Incidents', options: ['None', 'Yes'], detailsWhen: ['Yes'], alertWhen: ['Yes'] },
];

/** Returns the keys of items that are missing an answer, or missing required details. */
export function missingItems(answers = {}) {
  const missing = [];
  for (const item of CHECKLIST) {
    const a = answers[item.key];
    if (!a || !item.options.includes(a.value)) {
      missing.push(item.key);
    } else if (item.detailsWhen?.includes(a.value) && !String(a.details ?? '').trim()) {
      missing.push(item.key);
    }
  }
  return missing;
}

/** One-line text for an answer, e.g. "Yes: 2 min, rested after". */
export function answerText(answer) {
  if (!answer?.value) return '';
  const d = String(answer.details ?? '').trim();
  return d ? `${answer.value}: ${d}` : answer.value;
}

/** True when an answer should be flagged straight away (e.g. a seizure). */
export function isAlert(key, answer) {
  const item = CHECKLIST.find((i) => i.key === key);
  return Boolean(item?.alertWhen?.includes(answer?.value));
}
