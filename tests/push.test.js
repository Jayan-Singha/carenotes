// Lock-screen alerts: the alert function's encryption and signing, who gets alerts, what they say,
// and the phone-side helpers. The keys below are the published example from RFC 8291, not real ones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { b64url, unb64url, encrypt, newVapidKeys, vapidHeader, pushRequest } from '../supabase/functions/alert/webpush.js';
import { alertRecipients, refuseAlert, alertMessage, appLink, contactFor } from '../supabase/functions/alert/logic.js';
import { b64urlToBytes, pushSupport, subRow, sameKey, incFromLink, alertsDue } from '../src/lib/push.js';

const subtle = globalThis.crypto.subtle;
const RFC = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  header: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  ciphertext: '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ',
};

async function ecdhPair(publicB64, privateB64) {
  const pub = unb64url(publicB64);
  const jwk = { kty: 'EC', crv: 'P-256', x: b64url(pub.slice(1, 33)), y: b64url(pub.slice(33)), d: privateB64 };
  return {
    privateKey: await subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']),
    publicKey: await subtle.importKey('raw', pub, { name: 'ECDH', namedCurve: 'P-256' }, true, []),
  };
}

async function hkdf(salt, ikm, info, length) {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** What a phone does with an alert: decrypts it with its own private key and secret (RFC 8291). */
async function phoneDecrypts(body, { privateKey, publicRaw, auth }) {
  const salt = body.slice(0, 16), idlen = body[20], asPublic = body.slice(21, 21 + idlen), sealed = body.slice(21 + idlen);
  const asKey = await subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: asKey }, privateKey, 256));
  const te = new TextEncoder();
  const info = new Uint8Array([...te.encode('WebPush: info\0'), ...publicRaw, ...asPublic]);
  const ikm = await hkdf(auth, shared, info, 32);
  const cek = await subtle.importKey('raw', await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const plain = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: nonce }, cek, sealed));
  assert.equal(plain.at(-1), 2, 'last record ends with the padding delimiter');
  return new TextDecoder().decode(plain.slice(0, -1));
}

async function newPhone() {
  const pair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const publicRaw = new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
  const auth = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return { privateKey: pair.privateKey, publicRaw, auth, sub: { endpoint: 'https://push.example.test/send/abc123', p256dh: b64url(publicRaw), auth: b64url(auth) } };
}

test('encryption matches the worked example in RFC 8291 byte for byte', async () => {
  const body = await encrypt({ p256dh: RFC.uaPublic, auth: RFC.auth, payload: unb64url(RFC.plaintext), as: await ecdhPair(RFC.asPublic, RFC.asPrivate), salt: unb64url(RFC.salt) });
  assert.equal(b64url(body), b64url(new Uint8Array([...unb64url(RFC.header), ...unb64url(RFC.ciphertext)])));
});

test('a phone can read the alert it is sent, and nobody else can', async () => {
  const phone = await newPhone(), other = await newPhone();
  const text = JSON.stringify(alertMessage({ appUrl: 'https://carenotes.example.test/app/', id: 'i_1' }));
  const body = await encrypt({ p256dh: phone.sub.p256dh, auth: phone.sub.auth, payload: text });
  assert.equal(await phoneDecrypts(body, phone), text);
  await assert.rejects(phoneDecrypts(body, { ...other, publicRaw: phone.publicRaw, auth: phone.auth }));
  const again = await encrypt({ p256dh: phone.sub.p256dh, auth: phone.sub.auth, payload: text });
  assert.notEqual(b64url(again), b64url(body), 'each alert is encrypted afresh');
});

test('bad phone keys and over-long alerts are refused', async () => {
  const phone = await newPhone();
  await assert.rejects(encrypt({ p256dh: 'AAAA', auth: phone.sub.auth, payload: 'x' }), /phone key/);
  await assert.rejects(encrypt({ p256dh: phone.sub.p256dh, auth: 'AAAA', payload: 'x' }), /phone secret/);
  await assert.rejects(encrypt({ p256dh: phone.sub.p256dh, auth: phone.sub.auth, payload: 'x'.repeat(5000) }), /too long/);
});

test('the request is signed with the cloud key (VAPID) and marked urgent', async () => {
  const keys = await newVapidKeys();
  assert.equal(unb64url(keys.publicKey).length, 65);
  assert.deepEqual(Object.keys(keys.privateJwk).sort(), ['crv', 'd', 'kty', 'x', 'y']);
  const phone = await newPhone();
  const now = Date.UTC(2026, 11, 21, 1, 0, 0);
  const req = await pushRequest({ subscription: phone.sub, payload: 'hi', vapid: { publicKey: keys.publicKey, privateJwk: keys.privateJwk, subject: 'https://carenotes.example.test' } });
  assert.equal(req.endpoint, phone.sub.endpoint);
  assert.equal(req.headers['Content-Encoding'], 'aes128gcm');
  assert.equal(req.headers.Urgency, 'high');
  assert.equal(req.headers.TTL, '86400');
  assert.equal(await phoneDecrypts(req.body, phone), 'hi');

  const header = await vapidHeader({ endpoint: phone.sub.endpoint, publicKey: keys.publicKey, privateJwk: keys.privateJwk, subject: 'https://carenotes.example.test', now });
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(header);
  assert.equal(k, keys.publicKey);
  const [h, c, sig] = jwt.split('.');
  assert.deepEqual(JSON.parse(new TextDecoder().decode(unb64url(h))), { typ: 'JWT', alg: 'ES256' });
  const claims = JSON.parse(new TextDecoder().decode(unb64url(c)));
  assert.equal(claims.aud, 'https://push.example.test');
  assert.equal(claims.sub, 'https://carenotes.example.test');
  assert.equal(claims.exp, now / 1000 + 12 * 3600, 'valid for 12 hours, under the 24 hour limit');
  const pub = await subtle.importKey('raw', unb64url(keys.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, unb64url(sig), new TextEncoder().encode(`${h}.${c}`)));
  await assert.rejects(pushRequest({ subscription: { ...phone.sub, endpoint: 'http://push.example.test/x' }, payload: 'hi', vapid: { publicKey: keys.publicKey, privateJwk: keys.privateJwk, subject: 'x' } }), /not valid/);
});

test('family and managers are alerted, never carers or whoever reported it', () => {
  const members = [
    { user_id: 'mia', role: 'manager' }, { user_id: 'fay', role: 'family' }, { user_id: 'cal', role: 'carer' },
    { user_id: 'ann', role: 'carer' }, { user_id: 'fay', role: 'family' },
  ];
  assert.deepEqual(alertRecipients(members, 'cal'), ['mia', 'fay']);
  assert.deepEqual(alertRecipients(members, 'fay'), ['mia'], 'a family member who reports an incident alerts the others');
  assert.deepEqual(alertRecipients([], 'cal'), []);
});

test('only the person who reported an incident can send its alert, and only once', () => {
  const inc = { kind: 'incident', deleted: false, created_by: 'cal' };
  assert.equal(refuseAlert(inc, 'cal', false), '');
  assert.equal(refuseAlert(inc, 'cal', true), 'already sent');
  assert.match(refuseAlert(inc, 'mia', false), /only the person/);
  assert.match(refuseAlert(inc, '', false), /only the person/);
  assert.equal(refuseAlert(null, 'cal'), 'not found');
  assert.equal(refuseAlert({ ...inc, kind: 'note' }, 'cal'), 'not an incident');
  assert.equal(refuseAlert({ ...inc, deleted: true }, 'cal'), 'deleted');
});

test('the lock screen shows no names or health details, and the alert opens the incident', () => {
  const m = alertMessage({ appUrl: 'https://carenotes.example.test/app/index.html?x=1#old', id: 'i_42' });
  assert.equal(m.web_push, 8030, 'declarative web push, so newer Safari shows it by itself');
  assert.equal(m.notification.title, 'New incident');
  assert.equal(m.notification.navigate, 'https://carenotes.example.test/app/index.html#inc=i_42');
  assert.equal(m.notification.tag, 'inc-i_42');
  assert.equal(m.notification.icon, 'https://carenotes.example.test/app/icons/icon-192.png');
  assert.equal(Object.keys(m).join(), 'web_push,notification', 'nothing else is sent');
  const t = alertMessage({ appUrl: 'https://carenotes.example.test/app/', test: true });
  assert.equal(t.notification.title, 'CareNotes test alert');
  assert.throws(() => appLink('javascript:alert(1)'), /not valid/);
  assert.throws(() => appLink('http://carenotes.example.test/'), /not valid/);
  assert.equal(appLink('http://127.0.0.1:8080/'), 'http://127.0.0.1:8080/', 'local testing works');
  assert.equal(contactFor('https://carenotes.example.test/app/'), 'https://carenotes.example.test');
  assert.match(contactFor('http://127.0.0.1:8080/'), /^https:\/\//);
});

test('phone side: what each phone can do', () => {
  const base = { hasSW: true, hasPush: true, hasNotification: true, permission: 'default', ios: false, standalone: false };
  assert.equal(pushSupport(base), 'ok');
  assert.equal(pushSupport({ ...base, permission: 'denied' }), 'blocked');
  assert.equal(pushSupport({ ...base, ios: true }), 'install', 'iPhone needs CareNotes on the Home Screen first');
  assert.equal(pushSupport({ ...base, ios: true, standalone: true }), 'ok');
  assert.equal(pushSupport({ ...base, ios: true, standalone: true, hasPush: false }), 'no', 'older iPhones');
  assert.equal(pushSupport({ ...base, hasSW: false }), 'no');
});

test('phone side: keys, subscriptions, links and the queue', () => {
  assert.deepEqual([...b64urlToBytes('BAEC_w')], [4, 1, 2, 255]);
  const sub = { endpoint: 'https://push.example.test/1', toJSON: () => ({ endpoint: 'https://push.example.test/1', keys: { p256dh: 'p', auth: 'a' } }) };
  assert.deepEqual(subRow(sub, 'https://carenotes.example.test/'), { endpoint: 'https://push.example.test/1', p256dh: 'p', auth: 'a', app_url: 'https://carenotes.example.test/' });
  const key = new Uint8Array([4, 1, 2]);
  assert.ok(sameKey({ options: { applicationServerKey: key.buffer } }, key));
  assert.ok(!sameKey({ options: { applicationServerKey: new Uint8Array([4, 1, 3]).buffer } }, key), 'a new cloud key needs a new subscription');
  assert.ok(sameKey({}, key), "can't tell, so keep it");
  assert.equal(incFromLink('https://x.test/app/#inc=i_1%2Fa'), 'i_1/a');
  assert.equal(incFromLink('#type=recovery'), null);
  assert.equal(incFromLink('#inc=%E0%A4%A'), null, 'a broken link is ignored');
  const now = Date.UTC(2026, 11, 21);
  assert.deepEqual(alertsDue([{ id: 'a', at: now - 1000 }, { id: 'b', at: now - 25 * 3600 * 1000 }, null], now).map((q) => q.id), ['a'], 'alerts older than a day are dropped');
});
