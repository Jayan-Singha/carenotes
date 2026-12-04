// A pretend cloud for the phone check: same API as src/cloud.js, kept in this browser's sessionStorage.
// Loaded with page.addInitScript, so the real Supabase is never contacted in tests.
(() => {
  const K = 'fake-cloud';
  const load = () => JSON.parse(sessionStorage.getItem(K) || '{"users":[],"session":null,"teams":[],"members":[],"invites":[],"records":[],"files":[]}');
  const save = (s) => sessionStorage.setItem(K, JSON.stringify(s));
  const tick = () => new Promise((r) => setTimeout(r, 30));
  let clock = Date.now();
  const now = () => new Date((clock += 1000)).toISOString();
  const me = (s) => s.users.find((u) => u.id === s.session) || null;
  const pub = (u) => (u ? { id: u.id, email: u.email, name: u.name } : null);
  globalThis.CARENOTES_FAKE_CLOUD = {
    async session() { await tick(); return pub(me(load())); },
    onAuth() {},
    async signUp({ name, email, password }) {
      await tick(); const s = load();
      if (s.users.some((u) => u.email === email.toLowerCase())) throw new Error('User already registered');
      const u = { id: `u${s.users.length + 1}`, name, email: email.toLowerCase(), password };
      s.users.push(u); s.session = u.id; save(s);
      return { user: pub(u), needsConfirm: false };
    },
    async signIn({ email, password }) {
      await tick(); const s = load();
      const u = s.users.find((x) => x.email === email.toLowerCase() && x.password === password);
      if (!u) throw new Error('Invalid login credentials');
      s.session = u.id; save(s); return pub(u);
    },
    async resetPassword() { await tick(); },
    async setPassword(password) { const s = load(); me(s).password = password; save(s); },
    async signOut() { const s = load(); s.session = null; save(s); },
    async teams() {
      await tick(); const s = load(); const u = me(s);
      for (const i of s.invites.filter((x) => x.email === u.email && !x.used_at)) {
        s.members.push({ team_id: i.team_id, user_id: u.id, name: i.name, role: i.role }); i.used_at = now();
      }
      save(s);
      return s.members.filter((m) => m.user_id === u.id).map((m) => ({ id: m.team_id, team: s.teams.find((t) => t.id === m.team_id).name, name: m.name, role: m.role }));
    },
    async createTeam(name) {
      const s = load(); const u = me(s); const id = `t${s.teams.length + 1}`;
      s.teams.push({ id, name }); s.members.push({ team_id: id, user_id: u.id, name: u.name, role: 'manager' }); save(s); return id;
    },
    async people(team) {
      await tick(); const s = load();
      return { members: s.members.filter((m) => m.team_id === team), invites: s.invites.filter((i) => i.team_id === team && !i.used_at) };
    },
    async invite(team, { email, name, role }) { const s = load(); s.invites.push({ id: `i${s.invites.length + 1}`, team_id: team, email, name, role }); save(s); },
    async removeMember(team, user) { const s = load(); s.members = s.members.filter((m) => !(m.team_id === team && m.user_id === user)); save(s); },
    async cancelInvite(id) { const s = load(); s.invites = s.invites.filter((i) => i.id !== id); save(s); },
    async pull(team, since) {
      await tick(); const s = load();
      return s.records.filter((r) => r.team_id === team && (!since || r.updated_at > since)).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
    },
    async push(team, rows) {
      await tick(); const s = load(); const sent = [];
      for (const r of rows) {
        const row = { ...structuredClone(r), team_id: team, deleted: !!r.deleted, updated_at: now() };
        const i = s.records.findIndex((x) => x.team_id === team && x.id === r.id);
        if (i >= 0) s.records[i] = row; else s.records.push(row);
        sent.push({ id: r.id, updated_at: row.updated_at });
      }
      save(s); return { sent, refused: [] };
    },
    async upload(team, name) { const s = load(); s.files.push(`${team}/${name}`); save(s); },
    async download() { return null; },
    subscribe() { return () => {}; },
  };
})();
