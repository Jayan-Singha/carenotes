// CareNotes alert function (Supabase Edge Function).
// When a carer reports an incident, their phone calls this once the incident is in the cloud.
// It sends a lock-screen alert to every family member and manager in that team at the same
// moment, so they hear about it even when CareNotes is closed.
//
// Deploy:  supabase functions deploy alert --no-verify-jwt
// (It checks the person's sign-in itself, because the new publishable keys aren't JWTs.)
// It needs no secrets of its own: it makes its signing key the first time it runs and keeps it
// in the push_keys table, which nobody can read through the app.
// Privacy: the lock screen only says "New incident". Nothing about the person or what happened
// is sent or logged.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { alertMessage, alertRecipients, contactFor, refuseAlert } from './logic.js';
import { newVapidKeys, pushRequest } from './webpush.js';

type Sub = { endpoint: string; p256dh: string; auth: string; app_url: string };

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const serverKey = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const db = createClient(Deno.env.get('SUPABASE_URL')!, serverKey!, { auth: { persistSession: false, autoRefreshToken: false } });

let keys: { public_key: string; private_jwk: JsonWebKey } | null = null;
async function signingKeys() {
  if (keys) return keys;
  const read = () => db.from('push_keys').select('public_key, private_jwk').eq('id', 1).maybeSingle();
  let { data, error } = await read();
  if (error) throw error;
  if (!data) {
    const made = await newVapidKeys();
    const added = await db.from('push_keys').insert({ id: 1, public_key: made.publicKey, private_jwk: made.privateJwk });
    if (added.error && added.error.code !== '23505') throw added.error; // 23505: another call made it first, so use that one
    ({ data, error } = await read());
    if (error || !data) throw error ?? new Error('No signing key');
  }
  return (keys = data);
}

/** Sends to every phone at once. Phones that have gone away are forgotten. Returns how many got it. */
async function send(subs: Sub[], message: (s: Sub) => unknown) {
  const k = await signingKeys();
  const gone: string[] = [];
  const results = await Promise.all(subs.map(async (s) => {
    try {
      const req = await pushRequest({
        subscription: s,
        payload: JSON.stringify(message(s)),
        vapid: { publicKey: k.public_key, privateJwk: k.private_jwk, subject: contactFor(s.app_url) },
      });
      const res = await fetch(req.endpoint, { method: 'POST', headers: req.headers, body: req.body });
      if (res.status === 404 || res.status === 410) gone.push(s.endpoint);
      else if (!res.ok) console.error('push service refused an alert', res.status);
      return res.ok;
    } catch (e) {
      console.error('could not send an alert', (e as Error).message);
      return false;
    }
  }));
  if (gone.length) await db.from('push_subs').delete().in('endpoint', gone);
  return results.filter(Boolean).length;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Use POST' }, 405);
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: who, error: authError } = token ? await db.auth.getUser(token) : { data: null, error: true };
    if (authError || !who?.user) return reply({ error: 'Sign in first' }, 401);
    const me = who.user.id;
    const { op, team, id } = await req.json().catch(() => ({}));

    // The public key phones need to turn alerts on.
    if (op === 'key') return reply({ publicKey: (await signingKeys()).public_key });

    // A test alert to my own phones only.
    if (op === 'test') {
      const { data: subs } = await db.from('push_subs').select('endpoint, p256dh, auth, app_url').eq('user_id', me);
      return reply({ sent: await send(subs ?? [], (s) => alertMessage({ appUrl: s.app_url, test: true })) });
    }

    // A new incident: alert family and managers in its team.
    if (op === 'incident') {
      if (typeof team !== 'string' || typeof id !== 'string') return reply({ error: 'not found' }, 403);
      const { data: rec } = await db.from('records').select('team_id, id, kind, deleted, created_by').eq('team_id', team).eq('id', id).maybeSingle();
      const { data: done } = rec
        ? await db.from('alerts_sent').select('record_id').eq('team_id', rec.team_id).eq('record_id', rec.id).maybeSingle()
        : { data: null };
      const why = refuseAlert(rec, me, Boolean(done));
      if (why === 'already sent') return reply({ sent: 0, already: true });
      if (why) return reply({ error: why }, 403);
      const { data: members } = await db.from('members').select('user_id, role').eq('team_id', rec.team_id);
      const to = alertRecipients(members ?? [], me);
      const { data: subs } = to.length
        ? await db.from('push_subs').select('endpoint, p256dh, auth, app_url').in('user_id', to)
        : { data: [] };
      const sent = await send(subs ?? [], (s) => alertMessage({ appUrl: s.app_url, id: rec.id }));
      await db.from('alerts_sent').insert({ team_id: rec.team_id, record_id: rec.id, phones: sent });
      return reply({ sent });
    }

    return reply({ error: 'Unknown request' }, 400);
  } catch (e) {
    console.error('alert function failed', (e as Error).message);
    return reply({ error: 'Something went wrong' }, 500);
  }
});
