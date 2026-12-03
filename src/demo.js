// Made-up sample data so the app can be tried without any real care information.
// Names, people and events here are fictional.

import { encodeWav } from './lib/wav.js';
import { addDays, shiftBaseName, weekStart, todayLocal } from './lib/naming.js';

const ok = {
  meals: { value: 'Eaten' },
  meds: { value: 'Given as charted' },
  activities: { value: 'Done' },
  seizures: { value: 'None' },
  incidents: { value: 'None' },
};

function silentWav() {
  return new Blob([encodeWav(new Float32Array(16000), 16000)], { type: 'audio/wav' });
}

/** Builds demo notes for the current week, with a few problems for the weekly check to find. */
export function demoNotes(client = 'Sam', today = todayLocal()) {
  const mon = weekStart(today);
  const rows = [
    { d: 0, shift: 'AM', start: '07:00', end: '15:00', worker: 'Priya', language: 'Telugu',
      text: `${client} woke at 7 and had porridge with banana. Morning medicines given at 8 as charted. We did a sensory session and a short walk to the park. ${client} was calm and smiled a lot.` },
    { d: 0, shift: 'PM', start: '15:00', end: '21:00', worker: 'Arjun', language: 'Punjabi',
      text: `Afternoon snack eaten. ${client} listened to music and played with the blocks. Dinner was pasta, about half eaten. Evening medicines at 7. Shower and bed routine went well.` },
    { d: 1, shift: 'Sleepover', start: '21:00', end: '07:00', worker: 'Maya', language: 'Nepali',
      text: `${client} settled at 9:30 and slept through until 6:15. Checked at 11, 2 and 5. No seizures seen. Changed once at 2. Calm in the morning.` },
    { d: 2, shift: 'AM', start: '07:00', end: '15:00', worker: 'Priya', language: 'Telugu',
      text: 'Good day.', confirmed: false, unclear: 'name of the new cream' },
    { d: 2, shift: 'PM', start: '14:30', end: '21:00', worker: 'Simran', language: 'Hindi',
      text: `Short seizure at 4:10 pm, about 1 minute, stiff then shaking in both arms. Rolled ${client} on side, timed it, stayed with ${client}. Rested after and was sleepy. Family told at 4:20. Dinner eaten later.`,
      checklist: { ...ok, seizures: { value: 'Yes', details: '4:10 pm, about 1 min, both arms, rested after' } } },
  ];
  return rows
    .filter((r) => addDays(mon, r.d) <= today)
    .map((r, i) => {
      const date = addDays(mon, r.d);
      const base = shiftBaseName({ client, date, shift: r.shift, worker: r.worker });
      return {
        id: `demo-${date}-${r.shift}-${i}`,
        demo: true,
        client,
        date,
        shift: r.shift,
        start: r.start,
        end: r.end,
        worker: r.worker,
        language: r.language,
        checklist: r.checklist ?? ok,
        originalText: '',
        englishNote: r.text,
        unclear: r.unclear ?? '',
        confirmed: r.confirmed ?? true,
        audioFile: `${base}.wav`,
        audioBlob: silentWav(),
        videoFile: `${base}.mp4`, // name only: sample notes have no real video
        videoBlob: null,
        savedAt: r.shift === 'Sleepover' ? `${addDays(date, 1)}T07:05:00` : `${date}T${r.end}:00`,
      };
    });
}
