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
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('carenotes-data-v2')).D.reports.length);
  if (saved < 1) problems.push(`${width}px: report was not saved`);
  await ctx.close();
}
await browser.close();
server.close();

if (problems.length) {
  console.error(`Phone check failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('Phone check passed at 360 and 390 px.');
