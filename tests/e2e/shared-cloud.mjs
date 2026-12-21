// A pretend cloud that several phones share at once, for tests that need more than one phone
// (a carer, a family member and a manager). Same API as src/cloud.js. It runs inside the test's
// web server: phones call POST /__cloud/<name> and get live changes from GET /__cloud/live (like Supabase Realtime).
// Nothing here talks to the real Supabase. Everything in it is made up.
// Lock-screen alerts use the real alert function's rules (supabase/functions/alert/logic.js); instead of
// going through a push service, each alert is kept in `deliveries` for the test to hand to the phone.
import { randomBytes } from 'node:crypto';
import { alertMessage, alertRecipients, refuseAlert } from '../../supabase/functions/alert/logic.js';

// A made-up public key in the right shape (65 bytes, starting 0x04). It signs nothing.
export const FAKE_PUSH_KEY = `B${'A'.repeat(86)}`;

export function createSharedCloud() {
  const s = { users: [], sessions: {}, teams: [], members: [], invites: [], records: [], files: [], subs: [], deliveries: [], alertsSent: new Set() };
  const listeners = new Set();
  let last = 0;
  const now = () => { let t = Date.now(); if (t <= last) t = last + 1; last = t; return new Date(t).toISOString(); };
  const pub = (u) => (u ? { id: u.id, email: u.email, name: u.name } : null);
  const meOf = (phone) => s.users.find((u) => u.id === s.sessions[phone]) || null;
  const member = (u, team) => u && s.members.find((m) => m.team_id === team && m.user_id === u.id);
  const mustBeMember = (u, team) => { if (!member(u, team)) throw new Error('permission denied for table records'); };
  const refused = (message, status) => Object.assign(new Error(message), { status });
  const signedIn = (phone) => { const u = meOf(phone); if (!u) throw refused('Sign in first', 401); return u; };

  const api = {
    session(phone) { return pub(meOf(phone)); },
    signUp(phone, { name, email, password }) {
      const e = String(email).toLowerCase();
      if (s.users.some((u) => u.email === e)) throw new Error('User already registered');
      const u = { id: `u${s.users.length + 1}`, name, email: e, password };
      s.users.push(u); s.sessions[phone] = u.id;
      return { user: pub(u), needsConfirm: false };
    },
    signIn(phone, { email, password }) {
      const u = s.users.find((x) => x.email === String(email).toLowerCase() && x.password === password);
      if (!u) throw new Error('Invalid login credentials');
      s.sessions[phone] = u.id; return pub(u);
    },
    resetPassword() {},
    setPassword(phone, password) { meOf(phone).password = password; },
    signOut(phone) { delete s.sessions[phone]; },
    // Like accept_invites in supabase/setup.sql: the invite's email and its code must both match.
    join(phone, code) {
      const u = meOf(phone); let n = 0;
      const want = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      for (const i of s.invites.filter((x) => want && x.email === u.email && !x.used_at && x.code === want)) {
        if (!member(u, i.team_id)) s.members.push({ team_id: i.team_id, user_id: u.id, name: i.name, role: i.role });
        i.used_at = now(); n++;
      }
      return n;
    },
    teams(phone) {
      const u = meOf(phone);
      return s.members.filter((m) => m.user_id === u.id)
        .map((m) => ({ id: m.team_id, team: s.teams.find((t) => t.id === m.team_id).name, name: m.name, role: m.role }));
    },
    createTeam(phone, name) {
      const u = meOf(phone); const id = `t${s.teams.length + 1}`;
      s.teams.push({ id, name }); s.members.push({ team_id: id, user_id: u.id, name: u.name, role: 'manager' }); return id;
    },
    people(phone, team) {
      mustBeMember(meOf(phone), team);
      return { members: s.members.filter((m) => m.team_id === team), invites: s.invites.filter((i) => i.team_id === team && !i.used_at) };
    },
    invite(phone, team, { email, name, role }) {
      mustBeMember(meOf(phone), team);
      const code = Array.from(randomBytes(8), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
      s.invites.push({ id: `i${s.invites.length + 1}`, team_id: team, email, name, role, code }); return code;
    },
    removeMember(phone, team, user) { s.members = s.members.filter((m) => !(m.team_id === team && m.user_id === user)); },
    cancelInvite(phone, id) { s.invites = s.invites.filter((i) => i.id !== id); },
    pull(phone, team, since) {
      mustBeMember(meOf(phone), team);
      return s.records.filter((r) => r.team_id === team && (!since || r.updated_at > since)).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
    },
    push(phone, team, rows) {
      const u = meOf(phone);
      mustBeMember(u, team);
      const sent = [];
      for (const r of rows) {
        const i = s.records.findIndex((x) => x.team_id === team && x.id === r.id);
        const row = { ...structuredClone(r), team_id: team, deleted: !!r.deleted, created_by: i >= 0 ? s.records[i].created_by : u.id, updated_at: now() };
        if (i >= 0) s.records[i] = row; else s.records.push(row);
        sent.push({ id: r.id, updated_at: row.updated_at });
        for (const l of listeners) if (l.team === team) l.send(row);
      }
      return { sent, refused: [] };
    },
    upload(phone, team, name) { mustBeMember(meOf(phone), team); s.files.push(`${team}/${name}`); },
    download() { return null; },
    // Lock-screen alerts, with the same rules as supabase/setup.sql and the alert function.
    pushKey(phone) { signedIn(phone); return { publicKey: FAKE_PUSH_KEY }; },
    savePush(phone, row) {
      const u = signedIn(phone);
      if (!/^https:\/\//.test(row.endpoint || '') || !row.p256dh || !row.auth) throw new Error('new row violates check constraint "push_subs_endpoint_check"');
      s.subs = s.subs.filter((x) => x.endpoint !== row.endpoint);
      s.subs.push({ ...row, user_id: u.id });
    },
    dropPush(phone, endpoint) { const u = signedIn(phone); s.subs = s.subs.filter((x) => !(x.endpoint === endpoint && x.user_id === u.id)); },
    alert(phone, team, id) {
      const u = signedIn(phone);
      const rec = s.records.find((r) => r.team_id === team && r.id === id);
      const why = refuseAlert(rec, u.id, s.alertsSent.has(`${team}/${id}`));
      if (why === 'already sent') return { sent: 0, already: true };
      if (why) throw refused(why, 403);
      const to = alertRecipients(s.members.filter((m) => m.team_id === team), u.id);
      const subs = s.subs.filter((x) => to.includes(x.user_id));
      for (const x of subs) s.deliveries.push({ endpoint: x.endpoint, user_id: x.user_id, message: alertMessage({ appUrl: x.app_url, id }) });
      s.alertsSent.add(`${team}/${id}`);
      return { sent: subs.length };
    },
    testAlert(phone) {
      const u = signedIn(phone);
      const subs = s.subs.filter((x) => x.user_id === u.id);
      for (const x of subs) s.deliveries.push({ endpoint: x.endpoint, user_id: x.user_id, message: alertMessage({ appUrl: x.app_url, test: true }) });
      return { sent: subs.length };
    },
  };

  /** Handles /__cloud/* requests. Returns false for any other path. */
  function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith('/__cloud/')) return false;
    const name = url.pathname.slice('/__cloud/'.length);
    if (name === 'live') {
      const team = url.searchParams.get('team');
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(': connected\n\n');
      const l = { team, send: (row) => res.write(`data: ${JSON.stringify(row)}\n\n`) };
      listeners.add(l);
      req.on('close', () => listeners.delete(l));
      return true;
    }
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let out;
      try {
        const { phone, args = [] } = JSON.parse(body || '{}');
        if (!api[name]) throw new Error(`no such cloud call: ${name}`);
        out = { value: api[name](phone, ...args) ?? null };
      } catch (e) {
        out = { error: e.message, status: e.status || 0 };
      }
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(out));
    });
    return true;
  }

  /** Make a ready team without going through the screens: users, members and the people they support. */
  function seed({ team, users, setup }) {
    s.teams.push({ id: team.id, name: team.name });
    for (const u of users) {
      s.users.push({ id: u.id, name: u.name, email: u.email, password: u.password });
      s.members.push({ team_id: team.id, user_id: u.id, name: u.name, role: u.role });
    }
    s.records.push({ team_id: team.id, id: 'setup', kind: 'setup', client: null, day: null, data: setup, deleted: false, updated_at: now() });
  }

  return { handle, seed, state: s, liveCount: () => listeners.size };
}
