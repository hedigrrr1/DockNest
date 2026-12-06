import test from 'node:test';
import assert from 'node:assert/strict';
import { ago, testState, usedByText, usedByShort } from '../web/connections/client.js';

const NOW = Date.parse('2026-11-19T12:00:00.000Z');
const offset = ms => new Date(NOW - ms).toISOString();

test('ago returns an empty string for missing or invalid dates', () => {
  assert.equal(ago('', NOW), '');
  assert.equal(ago('not-a-date', NOW), '');
  assert.equal(ago(null, NOW), '');
  assert.equal(ago(undefined, NOW), '');
});

test('ago formats future times and times under a minute as just now', () => {
  assert.equal(ago(new Date(NOW + 5 * 60 * 1000).toISOString(), NOW), 'just now');
  assert.equal(ago(offset(0), NOW), 'just now');
  assert.equal(ago(offset(59 * 1000), NOW), 'just now');
});

test('ago formats minutes, single and plural hours, yesterday, and days', () => {
  assert.equal(ago(offset(60 * 1000), NOW), '1 min ago');
  assert.equal(ago(offset(12 * 60 * 1000), NOW), '12 min ago');
  assert.equal(ago(offset(59 * 60 * 1000), NOW), '59 min ago');
  assert.equal(ago(offset(60 * 60 * 1000), NOW), '1 hour ago');
  assert.equal(ago(offset(2 * 60 * 60 * 1000), NOW), '2 hours ago');
  assert.equal(ago(offset(23 * 60 * 60 * 1000), NOW), '23 hours ago');
  assert.equal(ago(offset(30 * 60 * 60 * 1000), NOW), 'yesterday');
  assert.equal(ago(offset(4 * 24 * 60 * 60 * 1000), NOW), '4 days ago');
  assert.equal(ago(offset(29 * 24 * 60 * 60 * 1000), NOW), '29 days ago');
});

test('testState reports needs-review states for unreadable logins and missing required fields', () => {
  assert.deepEqual(
    testState({ secretReadable: false }),
    { state: 'needs-review', text: 'Enter the login again' },
  );
  assert.deepEqual(
    testState({ provider: 'telegram' }),
    { state: 'needs-review', text: 'Add the chat ID' },
  );
  assert.deepEqual(
    testState({ provider: 'telegram', values: { chatId: '' } }),
    { state: 'needs-review', text: 'Add the chat ID' },
  );
  assert.deepEqual(
    testState({ provider: 'email' }),
    { state: 'needs-review', text: 'Add recipients' },
  );
  assert.deepEqual(
    testState({ provider: 'email', values: { to: [] } }),
    { state: 'needs-review', text: 'Add recipients' },
  );
});

test('testState reports success, accepted, failed, and not tested states', () => {
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

  assert.deepEqual(
    testState({ provider: 'telegram', values: { chatId: '123456' }, lastTest: 'ok', lastTestAt: fiveMinAgo }),
    { state: 'success', text: 'Delivered · 5 min ago' },
  );
  assert.deepEqual(
    testState(
      { provider: 'email', values: { to: ['alerts@example.invalid'] }, lastTest: 'ok', lastTestAt: fiveMinAgo },
      { testNote: 'Queued by provider' },
    ),
    { state: 'success', text: 'Accepted · 5 min ago' },
  );
  assert.deepEqual(
    testState({ provider: 'webhook', lastTest: 'failed', lastTestAt: fiveMinAgo }),
    { state: 'failed', text: 'Failed · 5 min ago' },
  );
  assert.deepEqual(
    testState({ provider: 'webhook' }),
    { state: 'queued', text: 'Not tested' },
  );
  assert.deepEqual(
    testState({}),
    { state: 'queued', text: 'Not tested' },
  );
});

test('testState applies priority order when multiple conditions match', () => {
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

  assert.deepEqual(
    testState({ secretReadable: false, provider: 'telegram', values: {}, lastTest: 'ok', lastTestAt: fiveMinAgo }),
    { state: 'needs-review', text: 'Enter the login again' },
  );
  assert.deepEqual(
    testState({ secretReadable: false, provider: 'email', values: { to: [] }, lastTest: 'failed', lastTestAt: fiveMinAgo }),
    { state: 'needs-review', text: 'Enter the login again' },
  );
  assert.deepEqual(
    testState({ provider: 'telegram', values: {}, lastTest: 'ok', lastTestAt: fiveMinAgo }),
    { state: 'needs-review', text: 'Add the chat ID' },
  );
  assert.deepEqual(
    testState({ provider: 'email', values: { to: [] }, lastTest: 'ok', lastTestAt: fiveMinAgo }),
    { state: 'needs-review', text: 'Add recipients' },
  );
});

test('usedByText lists all app names or Not used when empty', () => {
  assert.equal(usedByText({}), 'Not used');
  assert.equal(usedByText({ usedBy: [] }), 'Not used');
  assert.equal(usedByText({ usedBy: [{ name: 'Shop' }] }), 'Shop');
  assert.equal(usedByText({ usedBy: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] }), 'A, B, C');
});

test('usedByShort summarizes multiple apps and handles zero or one app', () => {
  assert.equal(usedByShort({}), 'Not used');
  assert.equal(usedByShort({ usedBy: [] }), 'Not used');
  assert.equal(usedByShort({ usedBy: [{ name: 'Shop' }] }), 'Shop');
  assert.equal(usedByShort({ usedBy: [{ name: 'A' }, { name: 'B' }] }), 'A and 1 more');
  assert.equal(usedByShort({ usedBy: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] }), 'A and 2 more');
});
