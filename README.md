# CareNotes by CCDAS

End-of-shift notes for disability support workers, as an installable web app (PWA).
It follows the CareNotes prototype: one client in focus (☰ to switch), quick-log tiles
(water, food, medicine, toilet, sleep, activity, mood, personal care, seizure timer, vitals, NDIS goals, notes),
a schedule, a 6-step incident report, a care plan families can edit, and a Week tab with every carer's logs.

End shift works exactly like the prototype. The shift-notes brief lives in its own **Report** tab:
a 5-step shift report with a checklist (filled in from the carer's logs), a voice note in their own language (WAV),
an English note with read-aloud and a confirm tick, and a short selfie ID video. The Report tab also has a weekly
check (missing, blank, short or overlapping reports, with feedback for each worker) and a weekly PDF and CSV.

> All data in this repository is made up. Never commit real care notes, recordings or names.

## What it does (v0.1)

| Step | What happens |
| --- | --- |
| 1. Shift | Worker, language, date, AM / PM / Sleepover, start and end times |
| 2. Checklist | Meals, medication, activities, seizures, incidents. Seizures and incidents show an alert |
| 3. Voice note | ~30 s recorded as 16 kHz mono **WAV**, named `Client_YYYY-MM-DD_SHIFT_Worker.wav` |
| 4. ID video | ~30 s front-camera clip, same name (`.mp4` where the phone supports it, otherwise `.webm`) |
| 5. Read-back | English note, optional original-language text, an "unclear" box (don't guess), read-aloud and a confirm tick |
| Weekly check | Missing shifts, blank or short notes, missing files, unconfirmed notes, overlapping times, feedback per worker |
| Exports | Weekly PDF (print to PDF), CSV with the same columns as the Google Sheet, WAV / video / text per shift |

It works offline (service worker) and keeps everything on the phone (IndexedDB) for now.

**Incidents** reach family and managers at the same moment: a red alert bar on every screen until they open it,
plus a pop-up and a buzz when it arrives. If the carer has no signal, the app says it is not sent yet and sends it by itself later.
Family and managers can also turn on **lock-screen alerts** (Me → Alerts on this phone), so they hear about an incident
even when CareNotes is closed. The lock screen only says "New incident": no names or details. See [docs/CLOUD_SETUP.md](docs/CLOUD_SETUP.md).

## Run it

No build step and no dependencies.

```sh
npm start        # serves on http://localhost:8080
npm test         # unit tests (Node 20+)
npm run test:phone   # drives the app at 360 and 390 px; needs `npm i --no-save playwright` and `npx playwright install chromium`
npm run test:incident   # three phones at once: a carer reports an incident, family and manager are alerted together (in the app and on the lock screen)
```

Every push to `main` is tested and published to GitHub Pages (`.github/workflows/pages.yml`).
Open that link on a phone and choose "Add to Home Screen" to install it.

Camera and microphone need `https://` or `localhost`.
The app opens with made-up sample people and notes. Me → "Delete all data on this phone" starts fresh.

## Code map

```
index.html, manifest.webmanifest, sw.js   app shell, install info, offline cache
src/app.js         all screens (carer and family), sample data, handover and weekly check
src/recorder.js    WAV voice recorder and selfie video recorder
src/db.js          on-device storage (IndexedDB)
src/lib/           pure logic with unit tests: naming, WAV encoding, checklist, weekly check, CSV, alerts, invite codes
supabase/setup.sql tables and privacy rules for the cloud
supabase/functions/alert/   sends lock-screen alerts (web push) to family and managers
tests/             node:test unit tests
```

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md).

## Privacy

Notes hold personal and health information. Follow the NDIS Code of Conduct and the Australian Privacy Principles.
Real data must only live in the approved storage (Google Drive with named-people access, kept 7 years), never in this repository.

Copyright © CCDAS (Complex Care Disability Services). All rights reserved.

## Cloud (optional)
Sign-up, sign-in, invite-only teams and sync run on Supabase (Sydney). Without keys in `src/config.js` the app runs on sample data, on the phone only. Setup: [docs/CLOUD_SETUP.md](docs/CLOUD_SETUP.md).
