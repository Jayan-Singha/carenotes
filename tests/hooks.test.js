// Checks the agent team's TaskCompleted hook (.claude/hooks/task-done-check.mjs)
// in a throwaway git repo, so it never touches this one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const HOOK = resolve('.claude/hooks/task-done-check.mjs');

function repo(files) {
  const dir = mkdtempSync(join(tmpdir(), 'cn-hook-'));
  const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'Test');
  writeFileSync(join(dir, 'README.md'), '# fake\n');
  git('add', '.');
  git('commit', '-qm', 'start');
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), body);
  }
  return dir;
}

function runHook(dir) {
  const r = spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ hook_event_name: 'TaskCompleted', task_subject: 'Demo task' }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir, CARENOTES_HOOK_SKIP_TESTS: '1' },
  });
  rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout) : null;
}

test('lets a clean task close', () => {
  assert.equal(runHook(repo({ 'src/new.js': 'export const x = 1;\n' })), null);
});

test('blocks a voice recording', () => {
  const out = runHook(repo({ 'notes/Sam_2026-01-01_AM_CarerA.wav': 'RIFF' }));
  assert.equal(out.decision, 'block');
  assert.match(out.reason, /\.wav: recordings/);
  assert.match(out.reason, /Demo task/);
});

test('allows recordings under tests/fixtures', () => {
  assert.equal(runHook(repo({ 'tests/fixtures/beep.wav': 'RIFF' })), null);
});

test('blocks a Supabase secret key', () => {
  const out = runHook(repo({ 'src/keys.js': `export const k = '${'sb_secret_'}abcdefghijklmnop';\n` }));
  assert.equal(out.decision, 'block');
  assert.match(out.reason, /secret key/);
});

test('allows the publishable key', () => {
  assert.equal(runHook(repo({ 'src/config.js': "export const k = 'sb_publishable_abcdefghijklmnop';\n" })), null);
});
