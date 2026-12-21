// The phone's side of tests/e2e/shared-cloud.mjs. Loaded with page.addInitScript, so the app uses this
// instead of the real Supabase. Each phone (browser context) keeps its own id, so each has its own sign-in.
(() => {
  let phone = sessionStorage.getItem('fake-phone');
  if (!phone) { phone = Math.random().toString(36).slice(2); sessionStorage.setItem('fake-phone', phone); }
  const call = async (name, ...args) => {
    const r = await fetch(`/__cloud/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone, args }) });
    const j = await r.json();
    if (j.error) throw Object.assign(new Error(j.error), { status: j.status || 0 });
    return j.value;
  };
  const names = ['session', 'signUp', 'signIn', 'resetPassword', 'setPassword', 'signOut', 'join', 'teams', 'createTeam', 'people', 'invite', 'removeMember', 'cancelInvite', 'pull', 'push', 'download', 'savePush', 'dropPush', 'alert', 'testAlert'];
  const api = Object.fromEntries(names.map((n) => [n, (...a) => call(n, ...a)]));
  api.onAuth = () => {};
  api.upload = (team, name) => call('upload', team, name);
  api.pushKey = async () => (await call('pushKey')).publicKey;
  api.subscribe = (team, onRow) => {
    const es = new EventSource(`/__cloud/live?team=${encodeURIComponent(team)}`);
    es.onmessage = (e) => onRow(JSON.parse(e.data));
    return () => es.close();
  };
  globalThis.CARENOTES_FAKE_CLOUD = api;
})();
