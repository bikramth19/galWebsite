import assert from 'node:assert/strict';
import test from 'node:test';
import {validateEnquiry} from '../lib/server/enquiry.js';

const validEnquiry = {
  name: '  Alex Example ',
  email: 'alex@example.com',
  company: ' Example Co ',
  service: 'Web App Development',
  budget: '',
  project: '  Build a site. '
};

test('validates and trims an enquiry before storage', () => {
  assert.deepEqual(validateEnquiry(validEnquiry), {
    name: 'Alex Example',
    email: 'alex@example.com',
    company: 'Example Co',
    service: 'Web App Development',
    budget: '',
    project: 'Build a site.'
  });
});

test('rejects invalid email addresses and missing required details', () => {
  assert.throws(() => validateEnquiry({...validEnquiry, email: 'not-an-email'}), /valid email/);
  assert.throws(() => validateEnquiry({...validEnquiry, project: '  '}), /project/);
});

test('rejects fields that exceed their storage limits', () => {
  assert.throws(() => validateEnquiry({...validEnquiry, name: 'x'.repeat(81)}), /too long/);
});
