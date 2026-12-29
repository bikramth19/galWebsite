import assert from 'node:assert/strict';
import test from 'node:test';
import adminEnquiries from '../api/admin/enquiries.js';
import submitEnquiry from '../api/enquiries.js';
import {createSession, isAdminSession} from '../lib/server/auth.js';

function mockResponse() {
  return {
    headers: {},
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    }
  };
}

function setAdminEnvironment(t) {
  const keys = ['ADMIN_EMAIL', 'SESSION_SECRET'];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  process.env.ADMIN_EMAIL = 'owner@example.com';
  process.env.SESSION_SECRET = 'test-session-secret-with-over-32-bytes';
  t.after(() => {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
}

test('rejects invalid public enquiries before connecting to the database', async () => {
  const res = mockResponse();
  await submitEnquiry({
    method: 'POST',
    headers: {},
    body: {name: '', email: 'bad', service: 'General enquiry', project: ''}
  }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /name/);
});

test('requires a valid admin session before listing enquiries', async t => {
  setAdminEnvironment(t);
  const res = mockResponse();
  await adminEnquiries({method: 'GET', headers: {cookie: ''}, query: {}}, res);

  assert.equal(res.statusCode, 401);
  assert.match(res.body.error, /sign in/i);
});

test('accepts a signed admin session and rejects a tampered token', async t => {
  setAdminEnvironment(t);
  const token = await createSession('owner@example.com');
  const request = {headers: {cookie: `admin_session=${token}`}};

  assert.equal(await isAdminSession(request), true);
  assert.equal(await isAdminSession({
    headers: {cookie: `admin_session=${token.startsWith('a') ? 'b' : 'a'}${token.slice(1)}`}
  }), false);
});
