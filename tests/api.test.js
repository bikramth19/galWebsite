import assert from 'node:assert/strict';
import test from 'node:test';
import adminEnquiries from '../api/admin/enquiries.js';
import adminBlogs from '../api/admin/blogs.js';
import uploadBlogImage from '../api/admin/blog-images.js';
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

test('requires an admin session to manage blog posts and upload images', async t => {
  setAdminEnvironment(t);
  const blogRequest = {
    headers: {cookie: '', host: 'localhost', origin: 'http://localhost'},
    body: {}
  };

  const listResponse = mockResponse();
  await adminBlogs({...blogRequest, method: 'GET'}, listResponse);
  assert.equal(listResponse.statusCode, 401);

  const blogResponse = mockResponse();
  await adminBlogs({...blogRequest, method: 'POST'}, blogResponse);
  assert.equal(blogResponse.statusCode, 401);

  const imageResponse = mockResponse();
  await uploadBlogImage({...blogRequest, method: 'POST'}, imageResponse);
  assert.equal(imageResponse.statusCode, 401);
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
