// Three phones at once on a shared pretend cloud (tests/e2e/shared-cloud.mjs):
// a carer works two shifts and writes two shift notes, then reports an incident.
// The family member's phone and the manager's phone must both show the incident alert, at about the same time.
// An incident made with no signal must not claim to be sent, and must reach both phones once the signal is back.
// With lock-screen alerts turned on, family and manager phones get an alert (with no health details) that
// opens the incident, and nobody else does. This part uses full Chromium, which can show notifications.
// Run: npm run test:incident   (needs the "playwright" package and its Chromium). All people and notes are made up.
// Set SHOTS=<folder> to save a screenshot of each step.
import http from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createSharedCloud } from './shared-cloud.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const SHOTS = process.env.SHOTS || '';
if (SHOTS) await mkdir(SHOTS, { recursive: true });

const cloud = createSharedCloud();
cloud.seed({
  team: { id: 't1', name: 'Test team' },
  users: [
    { id: 'u-mia', name: 'Mia', email: 'mia@example.com', password: 'sample-pass-m', role: 'manager' },
    { id: 'u-fay', name: 'Fay', email: 'fay@example.com', password: 'sample-pass-f', role: 'family' },
    { id: 'u-cal', name: 'Cal', email: 'cal@example.com', password: 'sample-pass-c', role: 'carer' },
  ],
  setup: {
    clients: [{ id: 'c-alex', first: 'Alex', name: 'Alex Lee', ini: 'AL', age: '', flags: ['Epilepsy'], water: 1500, shift: 'Weekdays 2:00 to 6:00 pm', expect: { AM: 1, PM: 1, Sleepover: 0 } }],
    sched: { 'c-alex': [['14:00', 'Arrive, read handover', ''], ['17:45', 'Hand over', 'end']] },
    meds: { 'c-alex': [] },
    goals: { 'c-alex': [] },
  },
});

const server = http.createServer(async (req, res) => {
  if (cloud.handle(req, res)) return;
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  if (path.includes('..')) return res.writeHead(400).end();
  try {
    const body = await readFile(join(ROOT, path || 'index.html'));
    res.writeHead(200, { 'content-type': TYPES[extname(path || 'index.html')] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const problems = [];
const expect = (ok, what) => { if (!ok) problems.push(what); };
// Same check as phone-check.mjs: nothing runs off the screen and no button text is clipped.
const overflow = (page) => page.evaluate(() => {
  const W = innerWidth, bad = [];
  for (const el of document.querySelectorAll('#app *')) {
    if (el.closest('.fchips') || el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(`${el.tagName.toLowerCase()}.${el.className} off screen`);
  }
  for (const b of document.querySelectorAll('#app button')) if (!b.closest('.fchips') && b.scrollWidth > b.clientWidth + 2) bad.push(`button "${b.textContent.trim().slice(0, 30)}" clipped`);
  if (document.documentElement.scrollWidth > W) bad.push('page scrolls sideways');
  return bad.slice(0, 5);
});
const browser = await chromium.launch();

async function openPhone(who, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 760 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript({ path: fileURLToPath(new URL('./shared-cloud-client.js', import.meta.url)) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${who}: page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|EventSource/.test(m.text()) && problems.push(`${who}: console: ${m.text()}`));
  let n = 0;
  const p = {
    who, ctx, page,
    act: (a, id) => page.click(id ? `[data-act="${a}"][data-id="${id}"]` : `[data-act="${a}"]`),
    chip: async (k, v) => { if ((await page.getAttribute(`[data-chip="${k}"][data-v="${v}"]`, 'aria-pressed')) !== 'true') await page.click(`[data-chip="${k}"][data-v="${v}"]`); },
    body: () => page.textContent('.body'),
    toast: () => page.textContent('.toast'),
    shot: async (name) => {
      for (const b of await overflow(page)) problems.push(`${who} ${width}px ${name}: ${b}`);
      if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: join(SHOTS, `${who}-${String(++n).padStart(2, '0')}-${name}.png`) }); }
    },
    saved: () => page.waitForFunction(() => document.querySelector('.topstrip span')?.textContent.includes('saved'), null, { timeout: 8000 }),
  };
  return p;
}

async function signIn(p, email, password) {
  await p.page.goto(BASE);
  await p.act('auth', 'signin');
  await p.page.fill('[data-f=email]', email);
  await p.page.fill('[data-f=pw]', password);
  await p.act('signin');
  await p.page.waitForSelector('nav.tabs');
  await p.saved();
}

/** Waits for the incident alert on a family or manager phone. Returns when it showed (ms since epoch). */
const alertShown = (p, text, timeout = 10000) => p.page
  .waitForFunction((t) => document.querySelector('.alertbar')?.textContent.includes(t), text, { timeout, polling: 50 })
  .then(() => Date.now(), () => null);

const carer = await openPhone('carer', 360);
const family = await openPhone('family', 390);
const manager = await openPhone('manager', 360);

await signIn(family, 'fay@example.com', 'sample-pass-f');
await signIn(manager, 'mia@example.com', 'sample-pass-m');
await signIn(carer, 'cal@example.com', 'sample-pass-c');
expect((await carer.page.textContent('.hd h2')).includes('Alex'), 'carer does not see Alex');

// The family member is reading the care plan; the manager is on Updates. Alerts must show on any screen.
await family.page.click('[data-tab=f-plan]');
await family.shot('care-plan');
await manager.shot('updates');

// 1. Two shifts, two shift notes
const c = carer;
await c.page.click('.foot [data-go=checkin]'); await c.chip('stype', 'AM'); await c.shot('start-shift'); await c.act('startshift');
await c.act('form', 'water'); await c.chip('amt', '250 ml'); await c.act('save', 'water');
await c.page.click('.foot [data-go=endnote]'); await c.chip('mood', 'Good');
await c.page.fill('[data-f=text]', 'Morning shift. Alex ate all of breakfast and enjoyed a walk to the park.');
await c.shot('end-shift-1'); await c.act('sendnote');
await c.page.click('.foot [data-go=checkin]'); await c.chip('stype', 'PM'); await c.act('startshift');
await c.page.click('.foot [data-go=endnote]'); await c.chip('mood', 'Okay');
await c.page.fill('[data-f=text]', 'Afternoon shift. Quiet afternoon, a little tired after lunch, drank 1 litre of water.');
await c.shot('end-shift-2'); await c.act('sendnote');
await c.saved();
for (const [p, where] of [[family, 'family'], [manager, 'manager']]) {
  if (p === family) await p.page.click('[data-tab=f-updates]');
  await p.page.waitForFunction(() => { const t = document.querySelector('.body').textContent; return t.includes('ate all of breakfast') && t.includes('Quiet afternoon'); }, null, { timeout: 8000 })
    .catch(() => problems.push(`${where} does not see both shift notes`));
  await p.shot('two-notes');
}
await family.page.click('[data-tab=f-plan]');
expect(cloud.state.records.filter((r) => r.kind === 'note' && r.data.by === 'Cal').length === 2, 'the two shift notes did not reach the cloud');

// 2. An incident reaches family and managers at the same time
async function reportIncident(p, { kind, where, what, hurt, body, did }) {
  await p.page.click('[data-tab=c-today]');
  await p.page.click('.body [data-act=incstart]');
  await p.chip('kind', kind); await p.shot('incident-1'); await p.act('incnext');
  await p.chip('where', where); await p.act('incnext');
  await p.page.fill('[data-f=what]', what); await p.shot('incident-3'); await p.act('incnext');
  await p.chip('hurt', hurt); if (body) await p.chip('body', body); await p.act('incnext');
  for (const d of did) await p.chip('act', d);
  await p.act('incnext'); await p.shot('incident-check');
  await p.act('incsend');
  return Date.now();
}
const sentAt = await reportIncident(c, { kind: 'Fall', where: 'Kitchen', what: 'Alex slipped on a wet floor and fell onto one knee.', hurt: 'Minor', body: 'Knee', did: ['First aid', 'Called family'] });
const [famAt, manAt] = await Promise.all([alertShown(family, 'Fall'), alertShown(manager, 'Fall')]);
await c.shot('incident-sent');
expect(famAt, 'family phone did not show the incident alert');
expect(manAt, 'manager phone did not show the incident alert');
if (famAt && manAt) {
  console.log(`Incident alert: family after ${famAt - sentAt} ms, manager after ${manAt - sentAt} ms (gap ${Math.abs(famAt - manAt)} ms).`);
  expect(Math.abs(famAt - manAt) < 2000, `family and manager were alerted ${Math.abs(famAt - manAt)} ms apart`);
}
await family.shot('incident-alert'); await manager.shot('incident-alert');

// The family member opens it and marks it handled; the manager's phone sees that too, and the alert goes.
if (famAt) {
  await family.page.click('.alertbar');
  await family.page.waitForSelector('[data-act=closeinc]'); await family.shot('incident-open');
  expect(!(await family.page.$('.alertbar')), 'alert still shows after opening the incident');
  await family.act('closeinc');
  await manager.page.waitForFunction(() => !document.querySelector('.alertbar') && document.querySelector('.body').textContent.includes('Closed'), null, { timeout: 8000 })
    .catch(() => problems.push('manager does not see the incident closed by family'));
  await manager.shot('incident-closed');
}

// 3. No signal: the carer is told it isn't sent yet, and it goes out by itself when the signal is back
await c.ctx.setOffline(true);
await reportIncident(c, { kind: 'Behaviour', where: 'Community', what: 'Alex became upset at the shops and threw a bag.', hurt: 'No', did: ['Stayed with them', 'Removed hazard'] });
const offlineToast = await c.toast();
expect(!/^Sent/.test(offlineToast) && /signal/i.test(offlineToast), `with no signal the carer was told: "${offlineToast}"`);
await c.shot('incident-offline');
await c.page.click('[data-tab=c-incidents]');
expect((await c.body()).includes('Not sent yet'), 'unsent incident is not marked "Not sent yet" on the carer\'s phone');
await c.shot('incidents-offline');
await family.page.waitForTimeout(2500);
expect(!(await family.page.$('.alertbar')), 'family was alerted about an incident that was never sent');
await c.ctx.setOffline(false);
const [famAt2, manAt2] = await Promise.all([alertShown(family, 'Behaviour', 15000), alertShown(manager, 'Behaviour', 15000)]);
expect(famAt2 && manAt2, 'incident made with no signal did not reach family and manager once the signal was back');
await c.page.waitForFunction(() => !document.querySelector('.body').textContent.includes('Not sent yet'), null, { timeout: 8000 })
  .catch(() => problems.push('carer\'s incident still says "Not sent yet" after sending'));
await family.shot('incident-alert-2'); await c.shot('incidents-sent');

// 4. Lock-screen alerts. Family and manager turn them on in Me; a new incident then reaches their phones as an
// alert even with CareNotes closed. Headless phones can't reach a real push service, so each phone gets a pretend
// subscription, and the test hands the cloud's alert to the phone's service worker the way a push service would.
const full = await chromium.launch({ channel: 'chromium' });
const ORIGIN = new URL(BASE).origin;
async function alertPhone(who, email, password, width) {
  const ctx = await full.newContext({ viewport: { width, height: 760 }, isMobile: true, hasTouch: true });
  await ctx.grantPermissions(['notifications'], { origin: ORIGIN });
  await ctx.addInitScript({ path: fileURLToPath(new URL('./shared-cloud-client.js', import.meta.url)) });
  await ctx.addInitScript(() => {
    const KEY = 'pretend-push';
    const make = (saved) => ({
      endpoint: saved.endpoint,
      options: { applicationServerKey: Uint8Array.from(saved.key).buffer },
      toJSON: () => ({ endpoint: saved.endpoint, keys: { p256dh: `B${'x'.repeat(86)}`, auth: 'a'.repeat(22) } }),
      unsubscribe: async () => { localStorage.removeItem(KEY); return true; },
    });
    PushManager.prototype.subscribe = async (o) => {
      const saved = { endpoint: `https://push.example.test/${Math.random().toString(36).slice(2)}`, key: [...new Uint8Array(o.applicationServerKey)] };
      localStorage.setItem(KEY, JSON.stringify(saved));
      return make(saved);
    };
    PushManager.prototype.getSubscription = async () => { const s = localStorage.getItem(KEY); return s ? make(JSON.parse(s)) : null; };
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${who}: page error: ${e.message}`));
  const p = { who, ctx, page, act: (a) => page.click(`[data-act="${a}"]`), toast: () => page.textContent('.toast'),
    shot: async (name) => {
      for (const b of await overflow(page)) problems.push(`${who} ${width}px ${name}: ${b}`);
      if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: join(SHOTS, `${who}-${name}.png`) }); }
    },
    saved: () => page.waitForFunction(() => document.querySelector('.topstrip span')?.textContent.includes('saved'), null, { timeout: 8000 }) };
  await signIn(p, email, password);
  await page.evaluate(() => navigator.serviceWorker.ready);
  return p;
}
/** Hands an alert to the phone's service worker, as a push service would, and returns the alerts showing. */
async function deliver(p, message) {
  const cdp = await p.ctx.newCDPSession(p.page);
  const reg = new Promise((resolve) => cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { const r = e.registrations.find((x) => x.scopeURL === BASE && !x.isDeleted); if (r) resolve(r.registrationId); }));
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: ORIGIN, registrationId: await reg, data: JSON.stringify(message) });
  await p.page.waitForTimeout(500);
  return p.page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ title: n.title, body: n.body, tag: n.tag, url: n.data?.url })));
}
const fay2 = await alertPhone('family-alerts', 'fay@example.com', 'sample-pass-f', 390);
const mia2 = await alertPhone('manager-alerts', 'mia@example.com', 'sample-pass-m', 360);
for (const p of [fay2, mia2]) {
  await p.page.click('[data-tab=f-updates]');
  expect(await p.page.$('.body [data-act=pushon]'), `${p.who}: Updates does not offer to turn on alerts`);
  await p.shot('alerts-offer');
  await p.page.click('[data-tab=me]');
  await p.page.click('.body [data-act=pushon]');
  await p.page.waitForSelector('.body [data-act=pushtest]', { timeout: 8000 }).catch(() => problems.push(`${p.who}: alerts did not turn on`));
  await p.shot('alerts-on');
}
const subOf = (p) => p.page.evaluate(() => JSON.parse(localStorage.getItem('pretend-push') || 'null')?.endpoint);
const [fayEnd, miaEnd] = [await subOf(fay2), await subOf(mia2)];
expect(fayEnd && miaEnd && cloud.state.subs.some((x) => x.endpoint === fayEnd && x.user_id === 'u-fay') && cloud.state.subs.some((x) => x.endpoint === miaEnd && x.user_id === 'u-mia'),
  'the cloud did not keep the family and manager phones for alerts');

// The test alert reaches only the phone that asked for it.
await fay2.act('pushtest');
await fay2.page.waitForFunction(() => document.querySelector('.toast')?.textContent.includes('Test alert sent'), null, { timeout: 8000 })
  .catch(async () => problems.push(`family test alert: "${await fay2.toast()}"`));
const tests = cloud.state.deliveries.filter((d) => d.message.notification.tag === 'carenotes-test');
expect(tests.length === 1 && tests[0].endpoint === fayEnd, 'the test alert did not go to just the family phone');

// A new incident: one alert each for family and manager, none for the carer, and no health details on the lock screen.
const what = 'Alex was given the evening tablet 30 minutes late.';
await reportIncident(c, { kind: 'Medication error', where: 'Home', what, hurt: 'No', did: ['Called family'] });
const incId = await new Promise((resolve) => {
  const t0 = Date.now();
  const look = () => {
    const r = cloud.state.records.find((x) => x.kind === 'incident' && x.data?.what === what);
    if (r && cloud.state.deliveries.some((d) => d.message.notification.tag === `inc-${r.id}`)) resolve(r.id);
    else if (Date.now() - t0 > 15000) resolve(r?.id || null);
    else setTimeout(look, 100);
  };
  look();
});
const alerts = cloud.state.deliveries.filter((d) => d.message.notification.tag === `inc-${incId}`);
expect(incId, 'the new incident did not reach the cloud');
expect(alerts.length === 2, `expected 2 lock-screen alerts (family and manager), got ${alerts.length}`);
expect(alerts.some((d) => d.endpoint === fayEnd) && alerts.some((d) => d.endpoint === miaEnd), 'lock-screen alert missed the family or manager phone');
expect(!alerts.some((d) => d.user_id === 'u-cal'), 'the carer got a lock-screen alert for their own incident');
for (const d of alerts) {
  const text = JSON.stringify(d.message);
  expect(!/Alex|Medication|tablet|Cal\b/.test(text), `lock-screen alert shows health details or names: ${text}`);
}
for (const [p, end] of [[fay2, fayEnd], [mia2, miaEnd]]) {
  const msg = alerts.find((d) => d.endpoint === end)?.message;
  if (!msg) continue;
  const shown = (await deliver(p, msg)).find((n) => n.tag === `inc-${incId}`);
  expect(shown?.title === 'New incident', `${p.who}: phone did not show the "New incident" alert (${JSON.stringify(shown)})`);
  expect(shown?.url?.startsWith(BASE) && shown.url.endsWith(`#inc=${encodeURIComponent(incId)}`), `${p.who}: alert does not link to the incident (${shown?.url})`);
  // Tapping the alert opens CareNotes at the incident: from closed (family) or while it is open (manager).
  if (shown?.url) {
    if (p === fay2) await p.page.goto(`${BASE}icons/icon.svg`); // CareNotes closed
    await p.page.goto(shown.url);
    await p.page.waitForFunction((t) => document.querySelector('[data-act=closeinc]') && document.querySelector('.body').textContent.includes(t), what, { timeout: 10000 })
      .catch(() => problems.push(`${p.who}: tapping the alert did not open the incident`));
    await p.shot('alert-opened');
  }
}
// The alert goes out once, however often the carer's phone syncs.
await c.page.waitForTimeout(3000); // the carer's phone syncs again in this time
expect(cloud.state.deliveries.filter((d) => d.message.notification.tag === `inc-${incId}`).length === 2, 'the incident alert was sent more than once');

// Turning alerts off removes the phone from the cloud.
await mia2.page.click('[data-act=back]');
await mia2.page.click('[data-tab=me]');
await mia2.act('pushoff');
await mia2.page.waitForSelector('.body [data-act=pushon]', { timeout: 8000 }).catch(() => problems.push('manager could not turn alerts off'));
expect(!cloud.state.subs.some((x) => x.endpoint === miaEnd), 'the manager phone was still kept for alerts after turning them off');
console.log(`Lock-screen alerts: ${alerts.length} sent (family and manager), none to the carer, no health details.`);
await full.close();

await browser.close();
server.close();

if (problems.length) {
  console.error(`Incident alert check failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('Incident alert check passed: family and manager were alerted together (in the app and on the lock screen), and offline incidents send later.');
