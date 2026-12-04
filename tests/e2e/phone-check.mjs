// Phone-size check: drives the app in Chromium at 360 and 390 px wide (with a fake camera and mic)
// and fails if anything runs off the screen, a button's text is clipped, or the page logs an error.
// Run: npm run test:phone   (needs the "playwright" package and its Chromium)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = http.createServer(async (req, res) => {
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
const overflow = (page) => page.evaluate(() => {
  const W = innerWidth, bad = [];
  for (const el of document.querySelectorAll('#app *')) {
    if (el.closest('.fchips') || el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(`${el.tagName.toLowerCase()}.${el.className} off screen`);
  }
  for (const b of document.querySelectorAll('#app button')) {
    if (!b.closest('.fchips') && b.scrollWidth > b.clientWidth + 2) bad.push(`button "${b.textContent.trim().slice(0, 30)}" clipped`);
  }
  if (document.documentElement.scrollWidth > W) bad.push('page scrolls sideways');
  return bad.slice(0, 5);
});

const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
for (const width of [360, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: 760 }, isMobile: true, hasTouch: true, permissions: ['microphone', 'camera'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${width}px page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`${width}px console: ${m.text()}`));
  const check = async (screen) => { for (const p of await overflow(page)) problems.push(`${width}px ${screen}: ${p}`); };
  const act = (a, id) => page.click(id ? `[data-act="${a}"][data-id="${id}"]` : `[data-act="${a}"]`);
  const chip = (k, v) => page.click(`[data-chip="${k}"][data-v="${v}"]`);

  await page.goto(BASE); await check('welcome');
  await page.click('[data-role-pick=carer]'); await page.waitForSelector('.tiles'); await check('today');
  await act('form', 'water'); await chip('amt', '250 ml'); await check('water'); await act('save', 'water');
  await act('form', 'seizure'); await check('seizure'); await act('back');
  await act('menu'); await check('menu'); await page.click('.drawer [data-act=menu]');
  await page.click('[data-act=incstart]'); await check('incident'); await act('back');
  await page.click('.foot [data-go=checkin]'); await check('check-in'); await act('startshift');
  await page.click('.foot [data-go=endnote]'); await chip('mood', 'Good'); await check('end shift'); await act('sendnote');
  await page.click('[data-tab=c-report]'); await check('report'); await act('endstart');
  for (const [k, v] of [['mood', 'Good'], ['ck_meals', 'Eaten'], ['ck_meds', 'Given as charted'], ['ck_activities', 'Done'], ['ck_seizures', 'None'], ['ck_incidents', 'None']]) await chip(k, v);
  await check('report step 1'); await act('honext');
  await act('voice'); await page.waitForTimeout(1200); await check('recording'); await act('voice'); await page.waitForSelector('.rec audio'); await act('honext');
  await page.fill('[data-f=text]', 'Lunch eaten, medicines given at three as charted, swimming in the afternoon, calm and happy the whole shift today.');
  await act('confirm'); await check('report step 3'); await act('honext');
  await act('vid'); await page.waitForTimeout(600); await act('vid'); await page.waitForTimeout(1200); await act('vid'); await page.waitForSelector('video.clip');
  await check('report step 4'); await act('honext'); await check('report step 5'); await act('hosend');
  await page.click('[data-go=wcheck]'); await check('weekly check'); await act('back');
  await page.click('[data-tab=c-log]'); await check('week');
  await page.click('[data-go=trends]'); await check('trends'); await act('trange', '52'); await check('trends 1 year'); await act('back');
  await page.click('[data-tab=c-plan]'); await check('care plan');
  await page.click('.topstrip [data-role=family]'); await check('family updates');
  await page.click('[data-tab=f-progress]'); await check('family trends');
  await page.click('[data-tab=me]'); await check('family me');
  // Add a person and set them up
  await page.click('.sec [data-go="cedit:new"]'); await check('add person');
  await page.fill('[data-f=cfirst]', 'Alex'); await page.fill('[data-f=cflags]', 'Asthma, Gluten free'); await chip('cwater', '2 L');
  await page.fill('[data-f=eAM]', '2'); await act('csave', 'new'); await page.waitForSelector('[data-go^="sedit:"]'); await check('person setup');
  await page.click('[data-go^="sedit:"]'); await page.fill('[data-f=stime]', '12:30'); await page.fill('[data-f=stext]', 'Lunch'); await chip('stype', 'Food');
  await page.click('[data-act=sadd]'); await page.waitForSelector('.srow'); await check('schedule'); await act('back');
  await page.click('[data-go^="mlist:"]'); await page.click('.foot [data-go$="|new"]'); await page.fill('[data-f=mname]', 'Ventolin'); await page.fill('[data-f=mdose]', '2 puffs'); await page.fill('[data-f=mwhen]', 'If wheezy'); await chip('mprn', 'Only if needed');
  await check('add medicine'); await page.click('[data-act=msave]'); await page.waitForSelector('.row .tag'); await check('medicines'); await act('back');
  await page.click('[data-go^="gedit:"]'); await page.fill('[data-f=gtext]', 'Catch the bus with support'); await page.click('[data-act=gadd]'); await page.waitForSelector('.srow'); await check('goals'); await act('back');
  const alex = await page.evaluate(() => { const D = JSON.parse(localStorage.getItem('carenotes-data-v2')).D; const c = D.clients.find((x) => x.first === 'Alex'); return c && { water: c.water, sched: D.sched[c.id].length, meds: D.meds[c.id].length, goals: D.goals[c.id].length, am: c.expect.AM }; });
  if (!alex || alex.water !== 2000 || alex.sched !== 1 || alex.meds !== 1 || alex.goals !== 1 || alex.am !== 2) problems.push(`${width}px: person setup not saved (${JSON.stringify(alex)})`);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('carenotes-data-v2')).D.reports.length);
  if (saved < 1) problems.push(`${width}px: report was not saved`);
  await ctx.close();
}

// Cloud flow with a pretend cloud: manager signs up and makes a team, invites a carer, carer joins and syncs.
{
  const width = 360;
  const ctx = await browser.newContext({ viewport: { width, height: 760 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript({ path: fileURLToPath(new URL('./fake-cloud.js', import.meta.url)) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`cloud page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`cloud console: ${m.text()}`));
  const check = async (screen) => { for (const p of await overflow(page)) problems.push(`${width}px ${screen}: ${p}`); };
  const act = (a, id) => page.click(id ? `[data-act="${a}"][data-id="${id}"]` : `[data-act="${a}"]`);
  const cloud = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('fake-cloud')));

  await page.goto(BASE); await act('auth', 'signup'); await check('create account');
  await act('signup'); await page.waitForSelector('[role=alert]'); // empty form is refused
  await page.fill('[data-f=name]', 'Anita'); await page.fill('[data-f=email]', 'anita@example.com'); await page.fill('[data-f=pw]', 'sample-pass-1');
  await act('signup'); await page.waitForSelector('[data-act=teamnew]'); await check('join a team');
  await page.fill('[data-f=teamname]', 'Sample team'); await act('teamnew');
  await page.waitForSelector('.topstrip.cloud'); await page.waitForFunction(() => document.querySelector('.topstrip span').textContent.includes('saved'));
  let c = await cloud();
  if (!c.records.some((r) => r.kind === 'setup')) problems.push('cloud: manager did not send the team setup');
  if (c.records.length < 20) problems.push(`cloud: only ${c.records.length} records sent`);
  await page.click('[data-tab=me]'); await check('me signed in'); await act('people'); await page.waitForSelector('[data-chip=irole]'); await check('people');
  await page.fill('[data-f=iname]', 'Priya'); await page.fill('[data-f=iemail]', 'Priya@Example.com'); await page.click('[data-chip=irole][data-v=Carer]');
  await act('invite'); await page.waitForSelector('[data-act=uninvite]'); await check('people with invite');
  await act('back'); await act('signout'); await act('signout'); await page.waitForSelector('[data-act=auth][data-id=signup]');
  await act('auth', 'signup');
  await page.fill('[data-f=name]', 'Priya'); await page.fill('[data-f=email]', 'priya@example.com'); await page.fill('[data-f=pw]', 'sample-pass-2');
  await act('signup'); await page.waitForSelector('[data-tab=c-today]');
  await page.waitForFunction(() => document.querySelector('.topstrip span').textContent.includes('saved'));
  const before = (await cloud()).records.length;
  await act('form', 'water'); await page.click('[data-chip="amt"][data-v="250 ml"]'); await act('save', 'water');
  await page.waitForFunction((n) => JSON.parse(sessionStorage.getItem('fake-cloud')).records.length > n, before, { timeout: 8000 }).catch(() => problems.push('cloud: carer log was not sent'));
  c = await cloud();
  const mine = c.records.filter((r) => r.kind === 'log' && r.data.by === 'Priya' && r.data.type === 'water');
  if (!mine.length) problems.push('cloud: carer water log missing');
  if (c.members.find((m) => m.name === 'Priya')?.role !== 'carer') problems.push('cloud: carer did not join from the invite');
  await ctx.close();
}
await browser.close();
server.close();

if (problems.length) {
  console.error(`Phone check failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('Phone check passed at 360 and 390 px.');
