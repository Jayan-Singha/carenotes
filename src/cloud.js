// The only file that talks to Supabase. Everything the app needs from the cloud goes through `api`.
// Loads the Supabase library (vendor/) only when the cloud is set up, so the app still opens offline.
import { CLOUD } from './config.js';

const LIB = './vendor/supabase-js-2.119.2.umd.js';
let api = null;

export const cloudOn = () => Boolean(globalThis.CARENOTES_FAKE_CLOUD || (CLOUD.url && CLOUD.key));

function loadLib() {
  if (globalThis.supabase?.createClient) return Promise.resolve(globalThis.supabase);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = LIB;
    s.onload = () => resolve(globalThis.supabase);
    s.onerror = () => reject(new Error('Could not load the cloud library'));
    document.head.append(s);
  });
}

const fail = (error) => { if (error) throw new Error(error.message || String(error)); };

/** Plain-English messages for the errors people actually see. */
export function friendly(err) {
  const m = String(err?.message || err || '');
  if (/invalid login credentials/i.test(m)) return 'Email or password is wrong.';
  if (/email not confirmed/i.test(m)) return 'Open the email we sent you and tap the link first.';
  if (/already registered|already been registered/i.test(m)) return 'That email already has an account. Sign in instead.';
  if (/password should be at least|weak password/i.test(m)) return 'Use a longer password (at least 8 characters).';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute and try again.';
  if (/invites_waiting_email/.test(m)) return 'That email already has an invite waiting. Tap Send next to it to send it again.';
  if (/failed to fetch|network|load the cloud/i.test(m)) return 'No connection. Your work is saved on this phone and will send later.';
  return m || 'Something went wrong. Try again.';
}

/** Returns the cloud API, or null when the cloud isn't set up. */
export async function getApi() {
  if (api) return api;
  if (globalThis.CARENOTES_FAKE_CLOUD) return (api = globalThis.CARENOTES_FAKE_CLOUD);
  if (!cloudOn()) return null;
  const lib = await loadLib();
  const sb = lib.createClient(CLOUD.url, CLOUD.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const me = (u) => (u ? { id: u.id, email: u.email, name: u.user_metadata?.name || '' } : null);
  const redirect = location.href.split('#')[0].split('?')[0];
  // The alert function (supabase/functions/alert). Errors carry its reason and HTTP status.
  async function callAlert(body) {
    const { data, error } = await sb.functions.invoke('alert', { body });
    if (!error) return data;
    let why = '';
    const status = error.context?.status || 0;
    try { why = (await error.context.json()).error || ''; } catch { /* no reason given */ }
    throw Object.assign(new Error(why || error.message), { status });
  }

  api = {
    async session() { const { data } = await sb.auth.getSession(); return me(data.session?.user); },
    onAuth(cb) { sb.auth.onAuthStateChange((_e, s) => cb(me(s?.user))); },
    async signUp({ name, email, password }) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: redirect } });
      fail(error);
      return { user: me(data.user), needsConfirm: !data.session };
    },
    async signIn({ email, password }) { const { data, error } = await sb.auth.signInWithPassword({ email, password }); fail(error); return me(data.user); },
    async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect }); fail(error); },
    async setPassword(password) { const { error } = await sb.auth.updateUser({ password }); fail(error); },
    async signOut() { await sb.auth.signOut(); },

    /** Join the team that invited this email, with the invite's code. Returns how many invites it used (0: no match). */
    async join(code) { const { data, error } = await sb.rpc('accept_invites', { p_code: code }); fail(error); return data || 0; },
    /** My teams, with my role in each. */
    async teams() {
      const { data: { user } } = await sb.auth.getUser();
      const { data, error } = await sb.from('members').select('team_id, name, role, teams(name)').eq('user_id', user.id);
      fail(error);
      return data.map((m) => ({ id: m.team_id, team: m.teams?.name || 'Team', name: m.name, role: m.role }));
    },
    async createTeam(name) { const { data, error } = await sb.from('teams').insert({ name }).select('id').single(); fail(error); return data.id; },
    async people(team) {
      const [m, i] = await Promise.all([
        sb.from('members').select('user_id, name, role').eq('team_id', team).order('name'),
        sb.from('invites').select('id, email, name, role, code, used_at').eq('team_id', team).is('used_at', null).order('created_at'),
      ]);
      fail(m.error);
      return { members: m.data, invites: i.data || [] };
    },
    /** Adds an invite and returns its code, which goes in the invite message. */
    async invite(team, { email, name, role }) {
      const { data, error } = await sb.from('invites').insert({ team_id: team, email: email.toLowerCase(), name, role }).select('code').single();
      fail(error);
      return data.code;
    },
    async removeMember(team, user) { const { error } = await sb.from('members').delete().eq('team_id', team).eq('user_id', user); fail(error); },
    async cancelInvite(id) { const { error } = await sb.from('invites').delete().eq('id', id); fail(error); },

    /** Rows changed since `since` (an updated_at), oldest first, in pages of 1000. */
    async pull(team, since) {
      const out = [];
      for (let from = 0; ; from += 1000) {
        let q = sb.from('records').select('id, kind, client, day, data, deleted, updated_at').eq('team_id', team).order('updated_at').range(from, from + 999);
        if (since) q = q.gt('updated_at', since);
        const { data, error } = await q;
        fail(error);
        out.push(...data);
        if (data.length < 1000) return out;
      }
    },
    /** Send rows; returns them with the server's updated_at. Rows someone isn't allowed to change come back in `refused`. */
    async push(team, rows) {
      const sent = [], refused = [];
      for (let i = 0; i < rows.length; i += 200) {
        const part = rows.slice(i, i + 200).map((r) => ({ team_id: team, ...r }));
        const { data, error } = await sb.from('records').upsert(part, { onConflict: 'team_id,id' }).select('id, updated_at');
        if (!error) { sent.push(...data); continue; }
        if (!/row-level security|permission/i.test(error.message)) fail(error);
        for (const r of part) { // one by one, so one refused row doesn't block the rest
          const one = await sb.from('records').upsert(r, { onConflict: 'team_id,id' }).select('id, updated_at');
          if (one.error) refused.push(r.id); else sent.push(...one.data);
        }
      }
      return { sent, refused };
    },
    async upload(team, name, blob) {
      const { error } = await sb.storage.from('media').upload(`${team}/${name}`, blob, { upsert: false, contentType: blob.type });
      if (error && !/exists|duplicate/i.test(error.message)) fail(error);
    },
    async download(team, name) { const { data, error } = await sb.storage.from('media').download(`${team}/${name}`); fail(error); return data; },
    /** Lock-screen alerts: the cloud's public key, this phone on or off, and sending alerts. */
    async pushKey() { return (await callAlert({ op: 'key' })).publicKey; },
    async savePush(row) {
      const { error } = await sb.rpc('save_push', { p_endpoint: row.endpoint, p_p256dh: row.p256dh, p_auth: row.auth, p_app_url: row.app_url });
      fail(error);
    },
    async dropPush(endpoint) { const { error } = await sb.from('push_subs').delete().eq('endpoint', endpoint); fail(error); },
    /** Alert family and managers about an incident this person reported. Safe to call again. */
    alert(team, id) { return callAlert({ op: 'incident', team, id }); },
    testAlert() { return callAlert({ op: 'test' }); },
    /** Live changes from other phones. Returns a function that stops listening. */
    subscribe(team, onRow) {
      const ch = sb.channel(`records-${team}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `team_id=eq.${team}` }, (p) => p.new && onRow(p.new))
        .subscribe();
      return () => sb.removeChannel(ch);
    },
  };
  return api;
}
