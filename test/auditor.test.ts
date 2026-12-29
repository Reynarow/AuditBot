import { describe, it } from 'node:test';
import assert from 'node:assert';
import { normalizeUrl, calculateAuditScore } from '../src/services/auditor.js';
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

  it('calculateAuditScore should compute grade A for healthy secure site', () => {
    const score = calculateAuditScore({
      online: true,
      latencyMs: 120,
      ssl: {
        valid: true,
        issuer: "Let's Encrypt",
        validFrom: '2026-01-01T00:00:00.000Z',
        validTo: '2026-06-01T00:00:00.000Z',
        daysRemaining: 90,
        error: null,
      },
      meta: {
        title: 'Example',
        description: 'Description',
        ogImage: null,
        canonical: 'https://example.com/',
        robots: null,
      },
      security: {
        hsts: true,
        csp: true,
        xFrameOptions: true,
        xContentTypeOptions: true,
        referrerPolicy: true,
      },
    });
    assert.strictEqual(score.total, 100);
    assert.strictEqual(score.grade, 'A');
  });

  it('calculateAuditScore should compute grade F for offline insecure site', () => {
    const score = calculateAuditScore({
      online: false,
      latencyMs: 5000,
      ssl: {
        valid: false,
        issuer: null,
        validFrom: null,
        validTo: null,
        daysRemaining: null,
        error: 'Timeout',
      },
      meta: { title: null, description: null, ogImage: null, canonical: null, robots: null },
      security: {
        hsts: false,
        csp: false,
        xFrameOptions: false,
        xContentTypeOptions: false,
        referrerPolicy: false,
      },
    });
    assert.strictEqual(score.total, 0);
    assert.strictEqual(score.grade, 'F');
  });
});
