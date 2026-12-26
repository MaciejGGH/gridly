import test from 'node:test';
import assert from 'node:assert/strict';
import { platform, shareLinks } from '../src/menu.js';

test('tells Android, iPhone and iPad apart from computers', () => {
  assert.equal(platform('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5), 'android');
  assert.equal(platform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5), 'ios');
  assert.equal(platform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'ios');
  assert.equal(platform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), null);
  assert.equal(platform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10), null);
});

test('share links carry the whole address, encoded', () => {
  const url = 'https://example.com/gridly/?a=1&b=2';
  for (const [name, href] of shareLinks(url)) {
    assert.ok(href.includes(encodeURIComponent(url)), name);
  }
});
