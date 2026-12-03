# CareNotes by CCDAS

End-of-shift notes for disability support workers, as an installable web app (PWA).
A worker answers a short checklist, records a voice note in their own language,
records a short selfie video as an ID check, then confirms the English note before saving.
A weekly check finds missing, blank, vague or overlapping notes and drafts feedback for each worker.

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

## Run it

No build step and no dependencies.

```sh
npm start        # serves on http://localhost:8080
npm test         # unit tests (Node 20+)
```

Every push to `main` is tested and published to GitHub Pages (`.github/workflows/pages.yml`).
Open that link on a phone and choose "Add to Home Screen" to install it.

Camera and microphone need `https://` or `localhost`.
Settings → "Load sample notes" fills the app with made-up data.

## Code map

```
index.html, manifest.webmanifest, sw.js   app shell, install info, offline cache
src/app.js         screens: New note, Shifts, Weekly check, Settings
src/recorder.js    WAV voice recorder and selfie video recorder
src/db.js          on-device storage (IndexedDB)
src/demo.js        made-up sample notes
src/lib/           pure logic with unit tests: naming, WAV encoding, checklist, weekly check, CSV
tests/             node:test unit tests
```

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md).

## Privacy

Notes hold personal and health information. Follow the NDIS Code of Conduct and the Australian Privacy Principles.
Real data must only live in the approved storage (Google Drive with named-people access, kept 7 years), never in this repository.

Copyright © CCDAS (Complex Care Disability Services). All rights reserved.
