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
const FAKE = fileURLToPath(new URL('./fake-cloud.js', import.meta.url));

// The whole journey on a pretend cloud: a family member starts a team, sets up the person they support and
// invites a carer; the carer joins, logs, hands over and records a shift report; the family member sees it.
for (const width of [360, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: 760 }, isMobile: true, hasTouch: true, permissions: ['microphone', 'camera'] });
  await ctx.addInitScript({ path: FAKE });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${width}px page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`${width}px console: ${m.text()}`));
  const check = async (screen) => { for (const p of await overflow(page)) problems.push(`${width}px ${screen}: ${p}`); };
  const act = (a, id) => page.click(id ? `[data-act="${a}"][data-id="${id}"]` : `[data-act="${a}"]`);
  const chip = (k, v) => page.click(`[data-chip="${k}"][data-v="${v}"]`);
  const cloud = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('fake-cloud')));
  const saved = () => page.waitForFunction(() => document.querySelector('.topstrip span').textContent.includes('saved'), null, { timeout: 8000 });
  const home = async () => { while (!(await page.$('nav.tabs'))) await act('back'); };
  const expect = (ok, what) => { if (!ok) problems.push(`${width}px: ${what}`); };

  // 1. Family member makes an account and a team
  await page.goto(BASE); await check('welcome');
  expect(!(await page.$('[data-role-pick]')), 'sample role buttons still on the welcome screen');
  await act('auth', 'signup'); await check('create account');
  await act('signup'); await page.waitForSelector('[role=alert]');
  await page.fill('[data-f=name]', 'Anita'); await page.fill('[data-f=email]', 'anita@example.com'); await page.fill('[data-f=pw]', 'sample-pass-1');
  await act('signup'); await page.waitForSelector('[data-act=teamnew]'); await check('join a team');
  await page.fill('[data-f=teamname]', 'Test team'); await act('teamnew');
  await page.waitForSelector('.emptyhero'); await check('empty team');

  // 2. Add the person they support
  await page.click('.emptyhero [data-go="cedit:new"]'); await check('add person');
  await page.fill('[data-f=cfirst]', 'Alex'); await page.fill('[data-f=clast]', 'Lee'); await page.fill('[data-f=cflags]', 'Epilepsy, Soft food'); await chip('cwater', '2 L');
  await page.fill('[data-f=ePM]', '2'); await act('csave', 'new'); await page.waitForSelector('[data-go^="sedit:"]'); await check('person setup');
  await page.click('[data-go^="sedit:"]');
  for (const [t, x, k] of [['14:00', 'Arrive, read handover', ''], ['15:00', 'Afternoon tea', 'Food'], ['17:45', 'Hand over', 'End of shift']]) {
    await page.fill('[data-f=stime]', t); await page.fill('[data-f=stext]', x); if (k) await chip('stype', k); await page.click('[data-act=sadd]');
  }
  await page.waitForFunction(() => document.querySelectorAll('.srow').length === 3); await check('schedule'); await act('back');
  await page.click('[data-go^="mlist:"]'); await page.click('.foot [data-go$="|new"]');
  await page.fill('[data-f=mname]', 'Keppra'); await page.fill('[data-f=mdose]', '500 mg tablet'); await page.fill('[data-f=mwhen]', '8:00 am and 8:00 pm'); await chip('mprn', 'Every day');
  await check('add medicine'); await page.click('[data-act=msave]'); await page.waitForSelector('[data-go*="|m-"]'); await check('medicines'); await act('back');
  await page.click('[data-go^="gedit:"]'); await page.fill('[data-f=gtext]', 'Make a sandwich'); await page.click('[data-act=gadd]'); await page.waitForSelector('.srow'); await check('goals'); await act('back');
  await page.click('[data-act=planfor]'); await page.click('.foot [data-go="pedit:new"]'); await chip('cat', 'Seizures');
  await page.fill('[data-f=ptitle]', 'Seizure plan'); await page.fill('[data-f=pbody]', 'Time it. Keep Alex safe on their side. Over 5 minutes: call 000.');
  await check('add instruction'); await page.click('[data-act=psave]'); await page.waitForSelector('[data-go^="pedit:p-"]'); await check('care plan');
  // A second instruction added by mistake can be removed (two taps)
  await page.click('.foot [data-go="pedit:new"]'); await page.fill('[data-f=ptitle]', 'Oops'); await page.fill('[data-f=pbody]', 'Added by mistake');
  await page.click('[data-act=psave]'); await page.click('[data-go^="pedit:p-"]:has-text("Oops")'); await act('pdel'); await act('pdel');
  await page.waitForSelector('[data-go^="pedit:p-"]'); expect(!(await page.textContent('.body')).includes('Oops'), 'removed instruction still shows');
  await home(); await page.click('[data-tab=f-updates]'); await check('family updates (empty)');

  // 3. Invite a carer, then sign out
  await page.click('[data-tab=me]'); await check('family me'); await act('people'); await page.waitForSelector('[data-chip=irole]'); await check('people');
  await page.fill('[data-f=iname]', 'Priya'); await page.fill('[data-f=iemail]', 'Priya@Example.com'); await chip('irole', 'Carer');
  await act('invite'); await page.waitForSelector('[data-act=uninvite]'); await check('people with invite');
  expect(await page.isVisible('[data-act=shareinv]'), 'no copy/share invite button');
  await saved();
  let c = await cloud();
  const code = c.invites.find((i) => i.email === 'priya@example.com')?.code || '';
  const shown = `${code.slice(0, 4)}-${code.slice(4)}`;
  expect(/^[A-HJ-NP-Z2-9]{8}$/.test(code), 'the invite has no code');
  const note = await page.textContent('.card.soft');
  expect(note.includes(`#join=${code}`) && note.includes(shown), 'the invite note does not show the link with its code');
  expect((await page.textContent('.body')).includes(shown), 'the waiting invite does not show its code');
  // Send it again from the list: the message has the link with the code
  await page.evaluate(() => { navigator.share = async (d) => { window.sharedText = d.text; }; });
  await act('reinvite'); const msg = await page.evaluate(() => window.sharedText || '');
  expect(msg.includes(`#join=${code}`) && msg.includes('priya@example.com'), `the invite message is missing the link or email: ${msg}`);
  // Inviting the same email twice explains what to do
  await page.fill('[data-f=iname]', 'Priya'); await page.fill('[data-f=iemail]', 'priya@example.com'); await chip('irole', 'Carer');
  await act('invite'); await page.waitForSelector('[role=alert]');
  expect((await page.textContent('[role=alert]')).includes('already has an invite waiting'), 'no clear message for a second invite to the same email');
  expect(c.records.some((r) => r.kind === 'setup' && r.data.clients?.[0]?.first === 'Alex'), 'Alex was not saved to the cloud');
  await act('back'); await act('signout'); await act('signout'); await page.waitForSelector('[data-act=auth][data-id=signup]');

  // 4. The carer joins and works a shift. At 390 px she opens the invite link. At 360 px she opens the app
  // without it: the email alone doesn't let her in, and she types the code instead.
  if (width === 390) {
    await page.goto(`${BASE}icons/icon.svg`); await page.goto(`${BASE}#join=${code}`); await page.waitForSelector('[data-act=signup]');
    expect((await page.textContent('.body')).includes(shown), 'the invite link did not keep the code');
    await check('create account with invite code');
    expect(!(await page.url()).includes('#join'), 'the invite code was left in the address bar');
  } else await act('auth', 'signup');
  await page.fill('[data-f=name]', 'Priya'); await page.fill('[data-f=email]', 'priya@example.com'); await page.fill('[data-f=pw]', 'sample-pass-2');
  await act('signup');
  if (width === 360) {
    await page.waitForSelector('[data-act=teamjoin]'); await check('join with a code');
    expect(!(await cloud()).members.some((m) => m.name === 'Priya'), 'the carer joined with just the invited email');
    await page.fill('[data-f=jcode]', 'WRONG234'); await act('teamjoin'); await page.waitForSelector('[role=alert]');
    expect((await page.textContent('[role=alert]')).includes("doesn't match"), 'no message for a wrong invite code');
    await check('wrong invite code');
    await page.fill('[data-f=jcode]', ` ${shown.toLowerCase()} `); await act('teamjoin');
  }
  await page.waitForSelector('.tiles'); await saved(); await check('carer today');
  expect(await page.evaluate(() => !localStorage.getItem('carenotes-join')), 'the used invite code was kept on the phone');
  expect((await page.textContent('.hd h2')).includes('Alex'), 'carer does not see Alex');
  await act('form', 'water'); await chip('amt', '250 ml'); await check('water'); await act('save', 'water');
  await act('form', 'meds'); await page.click('[data-chip^="m_"][data-v="Given"]'); await check('medicine log'); await act('savemeds');
  await act('form', 'seizure'); await check('seizure'); await act('back');
  await act('menu'); await check('menu'); await page.click('.drawer [data-act=menu]');
  await page.click('[data-act=incstart]'); await check('incident'); await act('back');
  await page.click('.foot [data-go=checkin]'); await check('check-in'); await act('startshift');
  await page.click('.foot [data-go=endnote]'); await chip('mood', 'Good'); await page.fill('[data-f=text]', 'Lovely afternoon, ate all of afternoon tea.'); await check('end shift'); await act('sendnote');
  await page.click('[data-tab=c-report]'); await check('report'); await act('endstart');
  for (const [k, v] of [['mood', 'Good'], ['ck_meals', 'Eaten'], ['ck_meds', 'Given as charted'], ['ck_activities', 'Done'], ['ck_seizures', 'None'], ['ck_incidents', 'None']]) { if ((await page.getAttribute(`[data-chip="${k}"][data-v="${v}"]`, 'aria-pressed')) !== 'true') await chip(k, v); }
  await check('report step 1'); await act('honext');
  await act('voice'); await page.waitForTimeout(1200); await check('recording'); await act('voice'); await page.waitForSelector('.rec audio'); await act('honext');
  await page.fill('[data-f=text]', 'Lunch eaten, medicines given at three as charted, swimming in the afternoon, calm and happy the whole shift today.');
  await act('confirm'); await check('report step 3'); await act('honext');
  await act('vid'); await page.waitForTimeout(600); await act('vid'); await page.waitForTimeout(1200); await act('vid'); await page.waitForSelector('video.clip');
  await check('report step 4'); await act('honext'); await check('report step 5'); await act('hosend');
  await page.click('[data-go=wcheck]'); await check('weekly check'); await act('back');
  await page.click('[data-tab=c-log]'); await check('week');
  await page.click('[data-go=trends]'); await check('trends'); await act('trange', '52'); await check('trends 1 year'); await act('back');
  await page.click('[data-tab=c-plan]'); await check('care plan (carer)');
  expect((await page.textContent('.body')).includes('Seizure plan'), 'carer does not see the care plan');
  await page.waitForFunction(() => { const c = JSON.parse(sessionStorage.getItem('fake-cloud')); return c.records.some((r) => r.kind === 'report') && c.records.some((r) => r.kind === 'note'); }, null, { timeout: 8000 }).catch(() => problems.push(`${width}px: carer's note and report did not reach the cloud`));
  c = await cloud();
  expect(c.members.find((m) => m.name === 'Priya')?.role === 'carer', 'carer did not join from the invite');
  expect(c.records.some((r) => r.kind === 'log' && r.data.by === 'Priya' && r.data.type === 'water'), 'carer water log missing from the cloud');
  expect(c.files.length >= 2, 'voice note and video were not uploaded');
  await page.click('[data-tab=c-today]'); await act('menu'); await page.click('.drawer [data-act=mgo][data-id=me]'); await act('signout'); await act('signout');
  await page.waitForSelector('[data-act=auth][data-id=signin]');

  // 5. The family member signs back in and sees the carer's work
  await act('auth', 'signin'); await check('sign in');
  await page.fill('[data-f=email]', 'anita@example.com'); await page.fill('[data-f=pw]', 'wrong-password'); await act('signin'); await page.waitForSelector('[role=alert]');
  await page.fill('[data-f=pw]', 'sample-pass-1'); await act('signin'); await page.waitForSelector('[data-tab=f-updates]'); await saved();
  await page.waitForFunction(() => document.querySelector('.body').textContent.includes('Lovely afternoon'), null, { timeout: 8000 }).catch(() => problems.push(`${width}px: family does not see the carer's note`));
  await check('family updates');
  await page.click('[data-tab=f-progress]'); await check('family trends');
  await ctx.close();
}

await browser.close();
server.close();

if (problems.length) {
  console.error(`Phone check failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('Phone check passed at 360 and 390 px.');
