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
