import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCode, showCode, codeFromLink, inviteMessage } from '../src/lib/invite.js';

test('invite codes: tidy, show, read from the link, and the message to send', () => {
  assert.equal(cleanCode(' k7pm-2qxa '), 'K7PM2QXA');
  assert.equal(cleanCode('abc'), '', 'too short to be a code');
  assert.equal(cleanCode(''), '');
  assert.equal(showCode('k7pm2qxa'), 'K7PM-2QXA');
  assert.equal(codeFromLink('https://x.test/app/#join=K7PM2QXA'), 'K7PM2QXA');
  assert.equal(codeFromLink('https://x.test/app/#inc=i_1'), '');
  assert.equal(codeFromLink('#join=%E0%A4%A'), '', 'a broken link is ignored');
  const msg = inviteMessage({ name: 'Sam', team: 'Test team', email: 'sam@example.com', link: 'https://x.test/app/', code: 'K7PM2QXA' });
  assert.ok(msg.includes('https://x.test/app/#join=K7PM2QXA'));
  assert.ok(msg.includes('K7PM-2QXA') && msg.includes('sam@example.com'));
});
