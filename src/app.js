// CareNotes by CCDAS: end-of-shift notes app.
// Plain JavaScript modules, no build step, so it runs from any static host.

import { db, askPersistentStorage } from './db.js';
import { VoiceRecorder, VideoRecorder, MAX_SECONDS } from './recorder.js';
import { SHIFTS, LANGUAGES, shiftBaseName, extensionFor, todayLocal, weekStart, addDays, folderPath } from './lib/naming.js';
import { CHECKLIST, missingItems, answerText, isAlert } from './lib/checklist.js';
import { weeklyCheck } from './lib/checks.js';
import { toCsv } from './lib/csv.js';
import { demoNotes } from './demo.js';

// ---------- settings ----------

const DEFAULT_SETTINGS = {
  client: 'Sam',
  team: [
    { name: 'Priya', language: 'Telugu' },
    { name: 'Arjun', language: 'Punjabi' },
    { name: 'Simran', language: 'Hindi' },
    { name: 'Maya', language: 'Nepali' },
  ],
  shiftTimes: { AM: ['07:00', '15:00'], PM: ['15:00', '21:00'], Sleepover: ['21:00', '07:00'] },
  minWords: 20,
};

let settings = structuredClone(DEFAULT_SETTINGS);

async function loadSettings() {
  const saved = await db.getSetting('settings');
  settings = { ...structuredClone(DEFAULT_SETTINGS), ...(saved ?? {}) };
}

async function saveSettings() {
  await db.setSetting('settings', settings);
}

// ---------- small helpers ----------

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ICONS = {
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4"/>',
  cam: '<path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  speak: '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
};
const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 3500);
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const prettyDate = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });

const fmtSecs = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function noteText(n) {
  const lines = [
    `CareNotes shift note: ${n.client}`,
    `Date: ${n.date}   Shift: ${n.shift} (${n.start} to ${n.end})`,
    `Worker: ${n.worker}   Language: ${n.language}`,
    '',
    ...CHECKLIST.map((i) => `${i.label}: ${answerText(n.checklist?.[i.key]) || '(not answered)'}`),
    '',
    'English note:',
    n.englishNote || '(blank)',
  ];
  if (n.originalText) lines.push('', `Original (${n.language}):`, n.originalText);
  if (n.unclear) lines.push('', `Unclear parts flagged: ${n.unclear}`);
  lines.push('', `Worker confirmed read-back: ${n.confirmed ? 'Yes' : 'No'}`, `Voice note: ${n.audioFile || 'none'}`, `Video: ${n.videoFile || 'none'}`, `Saved: ${n.savedAt}`);
  return lines.join('\n');
}

// ---------- router ----------

const ROUTES = {
  new: { title: 'New shift note', icon: 'note', render: renderNew },
  shifts: { title: 'Shifts', icon: 'list', render: renderShifts },
  week: { title: 'Weekly check', icon: 'check', render: renderWeek },
  settings: { title: 'Settings', icon: 'gear', render: renderSettings },
};

function currentRoute() {
  const key = location.hash.replace('#/', '').split('?')[0];
  return ROUTES[key] ? key : 'new';
}

async function render() {
  stopAllMedia();
  const key = currentRoute();
  const route = ROUTES[key];
  $('#title').textContent = route.title;
  $('#client-name').textContent = settings.client;
  document.title = `${route.title} · CareNotes`;
  $$('#tabs a').forEach((a) => a.setAttribute('aria-current', a.dataset.route === key ? 'page' : 'false'));
  // A fresh element each time, so listeners from the last screen are dropped.
  const old = $('#main');
  const main = old.cloneNode(false);
  old.replaceWith(main);
  await route.render(main);
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function renderTabs() {
  $('#tabs').innerHTML = Object.entries(ROUTES)
    .map(([key, r]) => `<a href="#/${key}" data-route="${key}">${icon(r.icon)}<span>${r.title.replace('New shift note', 'New note')}</span></a>`)
    .join('');
}

// ---------- new note ----------

let draft = null;
let voice = null;
let video = null;
let ticker = null;

function freshDraft() {
  const me = settings.team[0] ?? { name: '', language: 'English' };
  const hour = new Date().getHours();
  const shift = hour < 13 ? 'AM' : hour < 20 ? 'PM' : 'Sleepover';
  const [start, end] = settings.shiftTimes[shift];
  return {
    worker: me.name,
    language: me.language,
    date: todayLocal(),
    shift,
    start,
    end,
    checklist: {},
    originalText: '',
    englishNote: '',
    unclear: '',
    confirmed: false,
    audioBlob: null,
    videoBlob: null,
  };
}

function stopAllMedia() {
  clearInterval(ticker);
  voice?.cancel();
  voice = null;
  video?.release();
  video = null;
  window.speechSynthesis?.cancel();
}

function draftProblems(d) {
  const problems = [];
  if (!d.worker.trim()) problems.push('your name');
  const missing = missingItems(d.checklist);
  if (missing.length) problems.push('the checklist');
  if (!d.audioBlob) problems.push('the voice note');
  if (!d.videoBlob) problems.push('the ID video');
  if (!d.englishNote.trim()) problems.push('the English note');
  if (!d.confirmed) problems.push('the read-back tick');
  return problems;
}

function renderNew(main) {
  draft ??= freshDraft();
  const d = draft;
  const teamOptions = settings.team.map((t) => `<option value="${esc(t.name)}">`).join('');

  main.innerHTML = `
    <form id="note-form" novalidate>
      <section class="card" aria-labelledby="s1">
        <h2 id="s1"><span class="num">1</span> Shift</h2>
        <label>Your name
          <input name="worker" list="team" autocomplete="name" value="${esc(d.worker)}" required>
          <datalist id="team">${teamOptions}</datalist>
        </label>
        <label>Language you will speak in
          <select name="language">${LANGUAGES.map((l) => `<option ${l === d.language ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </label>
        <label>Date <input type="date" name="date" value="${esc(d.date)}" max="${todayLocal()}" required></label>
        <fieldset class="chips" role="radiogroup" aria-label="Shift">
          <legend>Shift</legend>
          ${SHIFTS.map((s) => `<label class="chip"><input type="radio" name="shift" value="${s}" ${s === d.shift ? 'checked' : ''}><span>${s}</span></label>`).join('')}
        </fieldset>
        <div class="two">
          <label>Start <input type="time" name="start" value="${esc(d.start)}"></label>
          <label>End <input type="time" name="end" value="${esc(d.end)}"></label>
        </div>
        <p class="file" id="basename"></p>
      </section>

      <section class="card" aria-labelledby="s2">
        <h2 id="s2"><span class="num">2</span> Checklist</h2>
        <p class="mute small">Answer every item.</p>
        ${CHECKLIST.map((item) => {
          const a = d.checklist[item.key] ?? {};
          return `<fieldset class="chips${item.alertWhen ? ' alertable' : ''}" data-item="${item.key}">
            <legend>${item.label}</legend>
            ${item.options.map((o) => `<label class="chip${item.alertWhen?.includes(o) ? ' red' : ''}"><input type="radio" name="ck-${item.key}" value="${esc(o)}" ${a.value === o ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}
            <label class="details" ${item.detailsWhen?.includes(a.value) ? '' : 'hidden'}>What happened?
              <textarea name="ckd-${item.key}" rows="2">${esc(a.details)}</textarea>
            </label>
          </fieldset>`;
        }).join('')}
        <div class="warn" id="alert-box" hidden>${icon('alert')}<span>Seizure or incident: follow the care plan and tell the family or supervisor now. Don't wait for this note.</span></div>
      </section>

      <section class="card" aria-labelledby="s3">
        <h2 id="s3"><span class="num">3</span> Voice note</h2>
        <p class="mute small">About 30 seconds in your language. Say your name, the date, the shift, meals, medicines, activities, any seizures and any incidents.</p>
        <div class="rec">
          <button type="button" class="btn" id="voice-btn">${icon('mic')} Record voice note</button>
          <div class="meter" aria-hidden="true"><span id="meter"></span></div>
          <p class="timer" id="voice-time" aria-live="polite"></p>
          <div id="voice-out"></div>
        </div>
      </section>

      <section class="card" aria-labelledby="s4">
        <h2 id="s4"><span class="num">4</span> ID video</h2>
        <p class="mute small">A short selfie video (up to 30 seconds) so we know who wrote the note. Say your name and the shift.</p>
        <video id="cam" playsinline muted hidden></video>
        <button type="button" class="btn" id="video-btn">${icon('cam')} Open camera</button>
        <p class="timer" id="video-time" aria-live="polite"></p>
        <div id="video-out"></div>
      </section>

      <section class="card" aria-labelledby="s5">
        <h2 id="s5"><span class="num">5</span> English note and read-back</h2>
        <p class="info small">Automatic transcription and translation are coming next. For now, type the note in plain English, or ask a supervisor to.</p>
        <label>English note
          <textarea name="englishNote" rows="6" placeholder="What did ${esc(settings.client)} eat? Which medicines and when? What activities? Any seizures or incidents? How did ${esc(settings.client)} seem?">${esc(d.englishNote)}</textarea>
        </label>
        <p class="small mute" id="words"></p>
        <details ${d.originalText ? 'open' : ''}>
          <summary>Original words in ${esc(d.language)} (optional)</summary>
          <textarea name="originalText" rows="3">${esc(d.originalText)}</textarea>
        </details>
        <label>Anything unclear? Write it here. Don't guess.
          <input name="unclear" value="${esc(d.unclear)}" placeholder="e.g. name of a medicine">
        </label>
        <button type="button" class="btn alt" id="speak-btn">${icon('speak')} Read the English note aloud</button>
        <label class="confirm"><input type="checkbox" name="confirmed" ${d.confirmed ? 'checked' : ''}>
          <span>I have read (or listened to) the English note and it matches what I said.</span></label>
      </section>

      <div class="savebar">
        <p class="small" id="todo" aria-live="polite"></p>
        <button class="btn" id="save-btn" type="submit">Save shift note</button>
      </div>
    </form>`;

  const form = $('#note-form', main);
  const sync = () => {
    const f = new FormData(form);
    d.worker = f.get('worker') ?? '';
    d.language = f.get('language');
    d.date = f.get('date');
    d.start = f.get('start');
    d.end = f.get('end');
    d.englishNote = f.get('englishNote') ?? '';
    d.originalText = f.get('originalText') ?? '';
    d.unclear = f.get('unclear') ?? '';
    d.confirmed = f.get('confirmed') === 'on';
    for (const item of CHECKLIST) {
      const value = f.get(`ck-${item.key}`);
      if (value) d.checklist[item.key] = { value, details: f.get(`ckd-${item.key}`) ?? '' };
      const box = $(`fieldset[data-item="${item.key}"] .details`, form);
      box.hidden = !item.detailsWhen?.includes(value);
    }
    $('#alert-box', form).hidden = !CHECKLIST.some((i) => isAlert(i.key, d.checklist[i.key]));
    let base = '';
    try {
      base = shiftBaseName({ client: settings.client, ...d });
    } catch {}
    $('#basename', form).textContent = base ? `Files will be named ${base}` : '';
    const words = d.englishNote.trim().split(/\s+/).filter(Boolean).length;
    $('#words', form).textContent = words ? `${words} words${words < settings.minWords ? `. Try for at least ${settings.minWords}.` : ''}` : '';
    const problems = draftProblems(d);
    $('#todo', form).textContent = problems.length ? `Still needed: ${problems.join(', ')}.` : 'Ready to save.';
    $('#save-btn', form).disabled = problems.length > 0;
  };

  form.addEventListener('input', sync);
  form.addEventListener('change', (e) => {
    if (e.target.name === 'shift') {
      d.shift = e.target.value;
      [d.start, d.end] = settings.shiftTimes[d.shift];
      form.start.value = d.start;
      form.end.value = d.end;
    }
    if (e.target.name === 'worker') {
      const member = settings.team.find((t) => t.name === e.target.value);
      if (member) form.language.value = member.language;
    }
    sync();
  });

  showVoiceResult();
  showVideoResult();
  wireVoice(form, sync);
  wireVideo(form, sync);

  $('#speak-btn', form).addEventListener('click', () => {
    const synth = window.speechSynthesis;
    if (!synth) return toast('Read-aloud is not available on this device.');
    synth.cancel();
    const u = new SpeechSynthesisUtterance(d.englishNote || 'The English note is empty.');
    u.lang = 'en-AU';
    u.rate = 0.9;
    synth.speak(u);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    sync();
    if (draftProblems(d).length) return;
    const base = shiftBaseName({ client: settings.client, ...d });
    const note = {
      id: crypto.randomUUID?.() ?? String(Date.now()),
      client: settings.client,
      date: d.date,
      shift: d.shift,
      start: d.start,
      end: d.end,
      worker: d.worker.trim(),
      language: d.language,
      checklist: d.checklist,
      originalText: d.originalText.trim(),
      englishNote: d.englishNote.trim(),
      unclear: d.unclear.trim(),
      confirmed: d.confirmed,
      audioFile: `${base}.wav`,
      audioBlob: d.audioBlob,
      videoFile: `${base}.${extensionFor(d.videoBlob.type)}`,
      videoBlob: d.videoBlob,
      savedAt: new Date().toISOString(),
    };
    await db.putNote(note);
    draft = null;
    toast(`Saved ${base}`);
    location.hash = '#/shifts';
  });

  sync();
}

function showVoiceResult() {
  const out = $('#voice-out');
  if (!draft.audioBlob) return (out.innerHTML = '');
  const url = URL.createObjectURL(draft.audioBlob);
  out.innerHTML = `<audio controls src="${url}"></audio><p class="small mute">Voice note recorded. Listen back, or record again.</p>`;
  $('#voice-btn').innerHTML = `${icon('mic')} Record again`;
}

function showVideoResult() {
  const out = $('#video-out');
  if (!draft.videoBlob) return (out.innerHTML = '');
  const url = URL.createObjectURL(draft.videoBlob);
  out.innerHTML = `<video controls playsinline src="${url}" class="clip"></video><p class="small mute">Video recorded.</p>`;
  $('#video-btn').innerHTML = `${icon('cam')} Record again`;
}

function wireVoice(form, sync) {
  const btn = $('#voice-btn', form);
  btn.addEventListener('click', async () => {
    if (voice) {
      clearInterval(ticker);
      const r = voice;
      voice = null;
      draft.audioBlob = await r.stop();
      $('#meter').style.width = '0';
      $('#voice-time').textContent = '';
      btn.classList.remove('red');
      showVoiceResult();
      sync();
      return;
    }
    try {
      stopAllMedia();
      voice = new VoiceRecorder();
      await voice.start();
    } catch (err) {
      voice = null;
      return toast('Could not use the microphone. Please allow microphone access.');
    }
    btn.innerHTML = `${icon('stop')} Stop recording`;
    btn.classList.add('red');
    ticker = setInterval(() => {
      if (!voice) return;
      const s = voice.elapsed();
      $('#voice-time').textContent = `Recording ${fmtSecs(s)}${s > 30 ? ' (you can stop now)' : ''}`;
      $('#meter').style.width = `${Math.round(voice.level() * 100)}%`;
      if (s >= MAX_SECONDS) btn.click();
    }, 200);
  });
}

function wireVideo(form, sync) {
  const btn = $('#video-btn', form);
  const cam = $('#cam', form);
  btn.addEventListener('click', async () => {
    if (video?.startedAt) {
      clearInterval(ticker);
      const r = video;
      video = null;
      draft.videoBlob = await r.stop();
      cam.hidden = true;
      cam.srcObject = null;
      $('#video-time').textContent = '';
      btn.classList.remove('red');
      showVideoResult();
      sync();
      return;
    }
    if (video) {
      video.start();
      btn.innerHTML = `${icon('stop')} Stop video`;
      btn.classList.add('red');
      ticker = setInterval(() => {
        if (!video) return;
        const s = video.elapsed();
        $('#video-time').textContent = `Recording ${fmtSecs(s)}`;
        if (s >= 30) btn.click();
      }, 250);
      return;
    }
    try {
      stopAllMedia();
      video = new VideoRecorder();
      cam.hidden = false;
      await video.preview(cam);
      btn.innerHTML = `${icon('cam')} Start recording`;
    } catch {
      video = null;
      cam.hidden = true;
      toast('Could not use the camera. Please allow camera access.');
    }
  });
}

// ---------- shifts list ----------

async function renderShifts(main) {
  const notes = (await db.allNotes()).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start));
  if (!notes.length) {
    main.innerHTML = `<div class="empty"><p>No shift notes yet.</p>
      <a class="btn" href="#/new">Write the first note</a>
      <button class="btn alt" id="demo">Load sample notes (made up)</button></div>`;
    $('#demo', main).addEventListener('click', loadDemo);
    return;
  }
  const weeks = new Map();
  for (const n of notes) {
    const w = weekStart(n.date);
    if (!weeks.has(w)) weeks.set(w, []);
    weeks.get(w).push(n);
  }
  main.innerHTML = [...weeks]
    .map(([w, list]) => `<h2 class="week">Week of ${prettyDate(w)}</h2>${list.map(noteCard).join('')}`)
    .join('');

  main.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const note = notes.find((n) => n.id === btn.dataset.id);
    if (!note) return;
    if (btn.dataset.act === 'wav') download(note.audioBlob, note.audioFile);
    if (btn.dataset.act === 'video') download(note.videoBlob, note.videoFile);
    if (btn.dataset.act === 'txt') download(new Blob([noteText(note)], { type: 'text/plain' }), `${note.audioFile.replace(/\.wav$/, '')}.txt`);
    if (btn.dataset.act === 'delete') {
      if (btn.dataset.armed !== 'yes') {
        btn.dataset.armed = 'yes';
        btn.textContent = 'Tap again to delete';
        return;
      }
      await db.deleteNote(note.id);
      toast('Note deleted');
      render();
    }
  });

  // Media players are made only when a card is opened, to keep the list fast.
  $$('details.note', main).forEach((el) =>
    el.addEventListener('toggle', () => {
      if (!el.open || el.dataset.loaded) return;
      el.dataset.loaded = '1';
      const n = notes.find((x) => x.id === el.dataset.id);
      const media = $('.media', el);
      if (n.audioBlob) media.insertAdjacentHTML('beforeend', `<audio controls src="${URL.createObjectURL(n.audioBlob)}"></audio>`);
      if (n.videoBlob) media.insertAdjacentHTML('beforeend', `<video controls playsinline class="clip" src="${URL.createObjectURL(n.videoBlob)}"></video>`);
    }),
  );
}

function noteCard(n) {
  const alert = CHECKLIST.some((i) => isAlert(i.key, n.checklist?.[i.key]));
  const tags = [
    alert && '<span class="tag red">Seizure or incident</span>',
    n.audioFile ? '<span class="tag">Voice</span>' : '<span class="tag red">No voice</span>',
    n.videoFile ? '<span class="tag">Video</span>' : '<span class="tag red">No video</span>',
    n.confirmed ? '<span class="tag">Confirmed</span>' : '<span class="tag sand">Not confirmed</span>',
    n.unclear && '<span class="tag sand">Unclear parts</span>',
    n.demo && '<span class="tag sand">Sample</span>',
  ].filter(Boolean).join(' ');
  return `<details class="note${alert ? ' inc' : ''}" data-id="${esc(n.id)}">
    <summary><b>${prettyDate(n.date)} · ${esc(n.shift)} · ${esc(n.worker)}</b>
      <span class="meta">${esc(n.start)} to ${esc(n.end)} · spoke ${esc(n.language)}</span>
      <span class="tags">${tags}</span></summary>
    <dl>${CHECKLIST.map((i) => `<dt>${i.label}</dt><dd>${esc(answerText(n.checklist?.[i.key]) || 'Not answered')}</dd>`).join('')}</dl>
    <p>${esc(n.englishNote) || '<i>No English note</i>'}</p>
    ${n.unclear ? `<p class="small"><b>Unclear:</b> ${esc(n.unclear)}</p>` : ''}
    <div class="media"></div>
    <p class="file">${esc(folderPath(n))}</p>
    <div class="actions">
      ${n.audioBlob ? `<button class="btn alt sm" data-act="wav" data-id="${esc(n.id)}">${icon('down')} WAV</button>` : ''}
      ${n.videoBlob ? `<button class="btn alt sm" data-act="video" data-id="${esc(n.id)}">${icon('down')} Video</button>` : ''}
      <button class="btn alt sm" data-act="txt" data-id="${esc(n.id)}">${icon('down')} Text</button>
      <button class="btn alt red sm" data-act="delete" data-id="${esc(n.id)}">Delete</button>
    </div>
  </details>`;
}

// ---------- weekly check ----------

let weekShown = null;

async function renderWeek(main) {
  weekShown ??= weekStart(todayLocal());
  const notes = await db.allNotes();
  const r = weeklyCheck(notes, weekShown, { minWords: settings.minWords, client: settings.client });
  const fix = r.issues.filter((i) => i.level === 'fix');
  const check = r.issues.filter((i) => i.level === 'check');
  const byWorker = new Map();
  for (const i of r.issues.filter((x) => x.worker)) {
    if (!byWorker.has(i.worker)) byWorker.set(i.worker, new Set());
    byWorker.get(i.worker).add(i.feedback);
  }
  const isThisWeek = weekShown === weekStart(todayLocal());

  main.innerHTML = `
    <div class="weeknav">
      <button class="ib" id="prev" aria-label="Previous week">${icon('left')}</button>
      <h2>${prettyDate(r.monday)} to ${prettyDate(r.sunday)}</h2>
      <button class="ib" id="next" aria-label="Next week" ${isThisWeek ? 'disabled' : ''}>${icon('right')}</button>
    </div>
    <div class="stats">
      <div><b>${r.summary.notes}</b><span>notes</span></div>
      <div class="${r.summary.fix ? 'bad' : ''}"><b>${r.summary.fix}</b><span>to fix</span></div>
      <div class="${r.summary.check ? 'meh' : ''}"><b>${r.summary.check}</b><span>to check</span></div>
    </div>
    ${r.issues.length === 0 && r.notes.length ? '<p class="info">All notes look complete this week.</p>' : ''}
    ${fix.length ? `<section class="card"><h2>Must fix</h2><ul class="issues">${fix.map((i) => `<li>${esc(i.message)}</li>`).join('')}</ul></section>` : ''}
    ${check.length ? `<section class="card"><h2>Please check</h2><ul class="issues meh">${check.map((i) => `<li>${esc(i.message)}</li>`).join('')}</ul></section>` : ''}
    ${byWorker.size ? `<section class="card"><h2>Feedback for workers</h2>${[...byWorker]
      .map(([w, fb]) => `<div class="fb"><b>${esc(w)}</b><ul>${[...fb].map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        <button class="btn alt sm" data-copy="${esc(`Hi ${w}, thanks for your notes this week. ${[...fb].join(' ')}`)}">Copy message</button></div>`)
      .join('')}</section>` : ''}
    <div class="two">
      <button class="btn" id="print">${icon('print')} Weekly PDF</button>
      <button class="btn alt" id="csv">${icon('down')} Sheet (CSV)</button>
    </div>
    <p class="small mute">The PDF opens your phone's print screen. Choose "Save as PDF".</p>`;

  $('#prev', main).addEventListener('click', () => { weekShown = addDays(weekShown, -7); render(); });
  $('#next', main).addEventListener('click', () => { weekShown = addDays(weekShown, 7); render(); });
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      toast('Message copied');
    } catch {
      toast('Could not copy on this device');
    }
  });
  $('#csv', main).addEventListener('click', () => {
    const rows = r.notes.map((n) => ({
      ...n,
      ...Object.fromEntries(CHECKLIST.map((i) => [i.key, answerText(n.checklist?.[i.key])])),
    }));
    download(new Blob([toCsv(rows)], { type: 'text/csv' }), `${settings.client}_week_${r.monday}.csv`);
  });
  $('#print', main).addEventListener('click', () => printWeek(r));
}

function printWeek(r) {
  const made = new Date().toLocaleString('en-AU', { timeZone: 'Australia/Sydney', dateStyle: 'medium', timeStyle: 'short' });
  $('#print-area').innerHTML = `
    <h1>${esc(settings.client)}: shift notes, week of ${prettyDate(r.monday)}</h1>
    <p>${prettyDate(r.monday)} to ${prettyDate(r.sunday)} · ${r.summary.notes} notes · made ${esc(made)} (Sydney time)</p>
    ${r.issues.length ? `<h2>Gaps and checks</h2><ul>${r.issues.map((i) => `<li>${esc(i.message)}</li>`).join('')}</ul>` : '<p>No gaps found.</p>'}
    ${r.notes.map((n) => `<article>
      <h2>${prettyDate(n.date)} · ${esc(n.shift)} · ${esc(n.worker)}</h2>
      <p class="meta">${esc(n.start)} to ${esc(n.end)} · spoke ${esc(n.language)} · confirmed: ${n.confirmed ? 'yes' : 'no'}</p>
      <p>${CHECKLIST.map((i) => `<b>${i.label}:</b> ${esc(answerText(n.checklist?.[i.key]) || 'not answered')}`).join(' · ')}</p>
      <p>${esc(n.englishNote) || '<i>No English note</i>'}</p>
      ${n.unclear ? `<p><b>Unclear:</b> ${esc(n.unclear)}</p>` : ''}
      <p class="meta">Files: ${esc(n.audioFile || 'no voice note')}, ${esc(n.videoFile || 'no video')}</p>
    </article>`).join('')}
    <p class="meta">CareNotes by CCDAS. Confidential: contains personal and health information.</p>`;
  const oldTitle = document.title;
  document.title = `${settings.client}_week_${r.monday}`;
  window.print();
  document.title = oldTitle;
}

// ---------- settings ----------

async function renderSettings(main) {
  const st = settings;
  main.innerHTML = `
    <form id="settings-form" class="card">
      <h2>Client</h2>
      <label>Client first name <input name="client" value="${esc(st.client)}" required></label>
      <p class="small mute">Used in file names. Changing it doesn't rename notes already saved.</p>
      <h2>Team</h2>
      <div id="team-rows">${st.team.map(teamRow).join('')}</div>
      <button type="button" class="btn alt sm" id="add-member">Add worker</button>
      <h2>Usual shift times</h2>
      ${SHIFTS.map((s) => `<div class="two"><label>${s} start <input type="time" name="${s}-start" value="${st.shiftTimes[s][0]}"></label>
        <label>${s} end <input type="time" name="${s}-end" value="${st.shiftTimes[s][1]}"></label></div>`).join('')}
      <h2>Weekly check</h2>
      <label>Flag notes shorter than (words) <input type="number" name="minWords" min="0" max="200" value="${st.minWords}"></label>
      <button class="btn" type="submit">Save settings</button>
    </form>
    <section class="card">
      <h2>Data on this phone</h2>
      <p class="small">Notes and recordings are saved only on this device for now. Nothing is uploaded.</p>
      <p class="small mute" id="storage"></p>
      <button class="btn alt" id="demo">Load sample notes (made up)</button>
      <button class="btn alt red" id="wipe">Delete all notes on this phone</button>
    </section>
    <p class="small mute center">CareNotes by CCDAS · version 0.1.0</p>`;

  const form = $('#settings-form', main);
  $('#add-member', main).addEventListener('click', () => $('#team-rows', main).insertAdjacentHTML('beforeend', teamRow({ name: '', language: 'English' })));
  $('#team-rows', main).addEventListener('click', (e) => e.target.closest('[data-remove]')?.closest('.member').remove());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const names = f.getAll('member-name');
    const langs = f.getAll('member-lang');
    settings = {
      ...settings,
      client: String(f.get('client')).trim() || 'Client',
      team: names.map((n, i) => ({ name: String(n).trim(), language: langs[i] })).filter((m) => m.name),
      shiftTimes: Object.fromEntries(SHIFTS.map((s) => [s, [f.get(`${s}-start`), f.get(`${s}-end`)]])),
      minWords: Number(f.get('minWords')) || 0,
    };
    await saveSettings();
    draft = null;
    $('#client-name').textContent = settings.client;
    toast('Settings saved');
  });
  $('#demo', main).addEventListener('click', loadDemo);
  $('#wipe', main).addEventListener('click', async (e) => {
    const b = e.currentTarget;
    if (b.dataset.armed !== 'yes') {
      b.dataset.armed = 'yes';
      b.textContent = 'Tap again to delete everything';
      return;
    }
    await db.clearNotes();
    toast('All notes deleted');
    render();
  });
  if (navigator.storage?.estimate) {
    const { usage = 0 } = await navigator.storage.estimate();
    $('#storage', main).textContent = `Using about ${(usage / 1024 / 1024).toFixed(1)} MB.`;
  }
}

function teamRow(m) {
  return `<div class="member two">
    <label>Name <input name="member-name" value="${esc(m.name)}"></label>
    <label>Language <select name="member-lang">${LANGUAGES.map((l) => `<option ${l === m.language ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <button type="button" class="ib" data-remove aria-label="Remove ${esc(m.name || 'worker')}">✕</button>
  </div>`;
}

async function loadDemo() {
  for (const n of demoNotes(settings.client)) await db.putNote(n);
  toast('Sample notes added. They are made up.');
  location.hash = '#/week';
  render();
}

// ---------- start ----------

async function start() {
  renderTabs();
  await loadSettings();
  window.addEventListener('hashchange', render);
  const online = () => ($('#offline').hidden = navigator.onLine);
  window.addEventListener('online', online);
  window.addEventListener('offline', online);
  online();
  await render();
  askPersistentStorage();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

start();
