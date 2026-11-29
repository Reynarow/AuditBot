import { describe, it } from 'node:test';
import assert from 'node:assert';
import { normalizeUrl } from '../src/services/auditor.js';
import { extractHostname } from '../src/services/sslChecker.js';

describe('Auditor & SSL Services', () => {
  it('extractHostname should clean various URL shapes', () => {
    assert.strictEqual(extractHostname('example.com'), 'example.com');
    assert.strictEqual(extractHostname('https://google.com/path?foo=bar'), 'google.com');
    assert.strictEqual(extractHostname('http://sub.domain.org:8080/'), 'sub.domain.org');
    assert.strictEqual(extractHostname(''), '');
  });

  it('normalizeUrl should format domains into complete URLs', () => {
    const res1 = normalizeUrl('github.com');
    assert.strictEqual(res1.url, 'https://github.com/');
    assert.strictEqual(res1.hostname, 'github.com');

    const res2 = normalizeUrl('https://example.org/test');
    assert.strictEqual(res2.url, 'https://example.org/test');
    assert.strictEqual(res2.hostname, 'example.org');

    const res3 = normalizeUrl('http://my-portfolio.dev');
    assert.strictEqual(res3.url, 'http://my-portfolio.dev/');
    assert.strictEqual(res3.hostname, 'my-portfolio.dev');
  });

  it('normalizeUrl should throw on invalid domains', () => {
    assert.throws(() => normalizeUrl(''), /cannot be empty/);
    assert.throws(() => normalizeUrl('notadomain'), /Invalid domain name/);
  });
});
