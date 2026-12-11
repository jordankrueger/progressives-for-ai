import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrub } from '../../src/lib/error-reporting.js';

const loc = { origin: 'https://progressivesforai.com', pathname: '/x/' };

test('scrub drops user data and the query string from the page address', () => {
  const out = scrub({ user: { ip_address: '1.2.3.4' }, request: { url: 'https://progressivesforai.com/x/?email=a@b.c', headers: { Referer: 'r' } } }, loc);
  assert.equal(out.user, undefined);
  assert.deepEqual(out.request, { url: 'https://progressivesforai.com/x/' });
});

test('scrub strips query strings and fragments from stack frame addresses', () => {
  const out = scrub({ exception: { values: [{ stacktrace: { frames: [
    { filename: 'https://progressivesforai.com/x/?email=a@b.c#top', abs_path: 'https://progressivesforai.com/x/?t=1' },
    { filename: '/_astro/a.js' },
  ] } }] } }, loc);
  const [f1, f2] = out.exception.values[0].stacktrace.frames;
  assert.equal(f1.filename, 'https://progressivesforai.com/x/');
  assert.equal(f1.abs_path, 'https://progressivesforai.com/x/');
  assert.equal(f2.filename, '/_astro/a.js');
});

test('scrub strips addresses inside messages and drops extra data and breadcrumbs', () => {
  const out = scrub({ message: 'see https://x.org/a?token=1 now', extra: { __serialized__: { email: 'a@b.c' } }, breadcrumbs: [{}],
    exception: { values: [{ value: 'fetch https://api.x.org/v1/u?email=a@b.c#f failed' }] } }, loc);
  assert.equal(out.message, 'see https://x.org/a now');
  assert.equal(out.exception.values[0].value, 'fetch https://api.x.org/v1/u failed');
  assert.equal(out.extra, undefined);
  assert.equal(out.breadcrumbs, undefined);
});
