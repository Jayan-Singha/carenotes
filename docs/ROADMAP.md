# Roadmap

Week numbers follow the 10-week brief (ends Wed 3 Feb 2027).

- [x] **v0.1** PWA shell: checklist, WAV voice note, ID video, read-back, weekly check, PDF and CSV export, offline
- [ ] Confirm checklist items, seizure details and shift times with the family (placeholders in `src/lib/checklist.js`)
- [ ] Save each shift to Google Drive (`Client / Week of … / base name`) and add a row to the Google Sheet
- [ ] Transcribe the voice note and translate to plain English, then show it for read-back (needs family consent first)
- [ ] Flag unclear words from the transcript instead of guessing (Telugu first)
- [ ] Weekly PDF saved to Drive automatically with a timestamp
- [ ] Sign-in for named workers
- [ ] Test with 50 shifts, then a one-page team handover
