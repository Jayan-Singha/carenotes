// Web push for the alert function. Encrypts a message for one phone (RFC 8291, aes128gcm) and
// signs the request with the cloud's own key (VAPID, RFC 8292), so push services deliver it.
// Only Web Crypto is used: it runs in Supabase Edge Functions (Deno) and in Node 20+ for the tests.

const enc = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;
const RECORD_SIZE = 4096;

export function b64url(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function unb64url(text) {
  const s = String(text).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(s + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

async function hkdf(salt, ikm, info, length) {
  const key = await subtle().importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** A new key pair for signing alerts. The public half goes to phones; the private half never leaves the cloud. */
export async function newVapidKeys() {
  const pair = await subtle().generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const { kty, crv, x, y, d } = await subtle().exportKey('jwk', pair.privateKey);
  return { publicKey: b64url(await subtle().exportKey('raw', pair.publicKey)), privateJwk: { kty, crv, x, y, d } };
}

/**
 * Encrypts one message for one phone. p256dh and auth come from the phone's push subscription.
 * Tests may pass `as` (the one-off key pair) and `salt` to check against the RFC 8291 example.
 */
export async function encrypt({ p256dh, auth, payload, as, salt }) {
  const uaPublic = unb64url(p256dh);
  const authSecret = unb64url(auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error('The phone key is not valid');
  if (authSecret.length !== 16) throw new Error('The phone secret is not valid');
  const plain = concat(typeof payload === 'string' ? enc.encode(payload) : payload, new Uint8Array([2]));
  if (plain.length + 16 > RECORD_SIZE) throw new Error('The alert is too long');

  const pair = as || await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await subtle().exportKey('raw', pair.publicKey));
  const phoneKey = await subtle().importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await subtle().deriveBits({ name: 'ECDH', public: phoneKey }, pair.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  salt ||= globalThis.crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await subtle().importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: nonce }, key, plain));
  const size = new Uint8Array([0, 0, RECORD_SIZE >> 8, RECORD_SIZE & 255]);
  return concat(salt, size, new Uint8Array([asPublic.length]), asPublic, sealed);
}

/** The Authorization header that shows the alert comes from this cloud (VAPID). Valid for 12 hours. */
export async function vapidHeader({ endpoint, publicKey, privateJwk, subject, now = Date.now() }) {
  const part = (o) => b64url(enc.encode(JSON.stringify(o)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  const { kty, crv, x, y, d } = privateJwk;
  const key = await subtle().importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await subtle().sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned));
  return `vapid t=${unsigned}.${b64url(sig)}, k=${publicKey}`;
}

/** Everything fetch() needs to send one alert to one phone. */
export async function pushRequest({ subscription, payload, vapid, ttl = 86400, urgency = 'high' }) {
  if (!/^https:\/\//.test(subscription.endpoint)) throw new Error('The phone address is not valid');
  return {
    endpoint: subscription.endpoint,
    body: await encrypt({ p256dh: subscription.p256dh, auth: subscription.auth, payload }),
    headers: {
      Authorization: await vapidHeader({ endpoint: subscription.endpoint, ...vapid }),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: urgency,
    },
  };
}
