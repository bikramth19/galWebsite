import assert from 'node:assert/strict';
import test from 'node:test';
import {hashAdminPassword, verifyAdminPassword} from '../lib/server/password.js';

test('admin password hashes verify only the original password', async () => {
  const hash = await hashAdminPassword('a-long-enough-test-password');

  assert.match(hash, /^scrypt\$32768\$8\$1\$/);
  assert.equal(await verifyAdminPassword('a-long-enough-test-password', hash), true);
  assert.equal(await verifyAdminPassword('a-different-test-password', hash), false);
  assert.equal(await verifyAdminPassword('a-long-enough-test-password', 'invalid'), false);
});
