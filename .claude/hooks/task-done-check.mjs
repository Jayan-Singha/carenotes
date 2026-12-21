#!/usr/bin/env node
// TaskCompleted hook for the CareNotes agent team.
// A task can't be marked done until no real-looking data or keys were added and unit tests pass.
// Written in Node (not bash) so it works the same on Windows, macOS and Linux.
// Blocks by printing {"decision":"block","reason":...} and exiting 0, as the Claude Code hooks docs advise.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();

let subject = 'this task';
try {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  if (input.task_subject) subject = input.task_subject;
} catch { /* no or bad input: still run the checks */ }

const opts = { cwd: root, encoding: 'utf8', timeout: 280_000 };
const run = (cmd, args) => spawnSync(cmd, args, opts);
// On Windows npm is a .cmd file, which needs a shell.
const runNpmTest = () =>
  process.platform === 'win32' ? spawnSync('npm test --silent', { ...opts, shell: true }) : run('npm', ['test', '--silent']);

const block = (reason) => {
  process.stdout.write(JSON.stringify({ decision: 'block', reason }) + '\n');
  process.exit(0);
};

// 1. Fake-data rule: CareNotes is public.
const BANNED_EXT = /\.(wav|mp3|m4a|aac|mp4|webm|mov|pdf|csv)$/i;
const SECRET = /sb_secret_[A-Za-z0-9_-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/;

function changedFiles() {
  // Compare with the upstream branch when there is one, so files a teammate already committed are checked too.
  const base = run('git', ['merge-base', 'HEAD', '@{upstream}']);
  const since = base.status === 0 ? base.stdout.trim() : 'HEAD';
  const names = new Set();
  for (const r of [
    run('git', ['diff', '--name-only', since]),
    run('git', ['ls-files', '--others', '--exclude-standard']),
  ]) {
    if (r.status === 0) r.stdout.split(/\r?\n/).filter(Boolean).forEach((n) => names.add(n));
  }
  return [...names];
}

const problems = [];
for (const name of changedFiles()) {
  const full = join(root, name);
  if (!existsSync(full) || !statSync(full).isFile()) continue;
  if (name.startsWith('.claude/hooks/')) continue;
  if (BANNED_EXT.test(name)) {
    if (!name.startsWith('tests/fixtures/')) problems.push(`${name}: recordings, videos and exports must never be committed`);
    continue;
  }
  if (/(^|\/)\.env/.test(name)) { problems.push(`${name}: secrets file`); continue; }
  if (statSync(full).size > 2_000_000) continue;
  const text = readFileSync(full, 'utf8');
  if (!text.includes('\u0000') && SECRET.test(text)) problems.push(`${name}: looks like a Supabase secret key`);
}
if (problems.length) {
  block(`CareNotes is public, so only made-up data is allowed. Remove these before closing "${subject}":\n- ${problems.join('\n- ')}`);
}

// 2. Unit tests must pass.
if (process.env.CARENOTES_HOOK_SKIP_TESTS !== '1' && existsSync(join(root, 'package.json'))) {
  const t = runNpmTest();
  const missing = (t.error && t.error.code === 'ENOENT') || (process.platform === 'win32' && t.status === 1 && /not recognized/i.test(t.stderr || ''));
  if (missing) {
    process.stderr.write('npm not found, so the test gate was skipped. Install Node 20+ to turn it on.\n');
  } else if (t.status !== 0) {
    const tail = `${t.stdout || ''}${t.stderr || ''}`.trim().split(/\r?\n/).slice(-25).join('\n');
    block(`Unit tests fail. Fix them before closing "${subject}":\n${tail}`);
  }
}
process.exit(0);
