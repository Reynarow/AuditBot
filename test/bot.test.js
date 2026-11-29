import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  escapeMarkdown,
  formatAuditReport,
  createAuditKeyboard,
  createLanguageKeyboard,
} from '../src/bot/bot.js';

describe('Bot Formatter & Keyboards', () => {
  it('escapeMarkdown should escape special characters', () => {
    assert.strictEqual(escapeMarkdown('hello_world*test`foo[bar'), 'hello\\_world\\*test\\`foo\\[bar');
    assert.strictEqual(escapeMarkdown('clean-domain.com'), 'clean-domain.com');
  });

  it('formatAuditReport should format an online report with valid SSL', () => {
    const report = {
      url: 'https://example.com',
      hostname: 'example.com',
      online: true,
      statusCode: 200,
      statusText: 'OK',
      latencyMs: 42,
      server: 'nginx',
      meta: {
        title: 'Example Domain',
        description: 'An example domain description',
        ogImage: null,
      },
      ssl: {
        valid: true,
        issuer: "Let's Encrypt",
        validFrom: '2026-01-01T00:00:00.000Z',
        validTo: '2026-04-01T00:00:00.000Z',
        daysRemaining: 60,
        error: null,
      },
      auditedAt: '2026-11-29T21:00:00.000Z',
      error: null,
    };

    const text = formatAuditReport(report, false);
    assert.ok(text.includes('ONLINE (200 OK)'));
    assert.ok(text.includes('42ms'));
    assert.ok(text.includes('nginx'));
    assert.ok(text.includes("Let's Encrypt"));
    assert.ok(text.includes('60 days remaining'));
    assert.ok(text.includes('Example Domain'));
    assert.ok(text.includes('Built by Reza | Web Audit & Uptime Bot'));
  });

  it('formatAuditReport should format an offline report gracefully', () => {
    const report = {
      url: 'https://down-site.test',
      hostname: 'down-site.test',
      online: false,
      statusCode: null,
      statusText: null,
      latencyMs: 1500,
      server: 'Unknown',
      meta: { title: null, description: null, ogImage: null },
      ssl: {
        valid: false,
        issuer: null,
        validFrom: null,
        validTo: null,
        daysRemaining: null,
        error: 'Connection timeout',
      },
      auditedAt: '2026-11-29T21:00:00.000Z',
      error: 'Host unreachable',
    };

    const text = formatAuditReport(report, false);
    assert.ok(text.includes('OFFLINE / UNREACHABLE'));
    assert.ok(text.includes('Issues Detected'));
  });

  it('createAuditKeyboard should create appropriate buttons', () => {
    const unmonitoredKb = createAuditKeyboard('example.com', false);
    assert.ok(unmonitoredKb.inline_keyboard[0].some((b) => b.text.includes('Monitor Uptime')));

    const monitoredKb = createAuditKeyboard('example.com', true);
    assert.ok(monitoredKb.inline_keyboard[0].some((b) => b.text.includes('Monitored')));
  });

  it('formatAuditReport and keyboards should support Persian (fa)', () => {
    const report = {
      url: 'https://example.com',
      hostname: 'example.com',
      online: true,
      statusCode: 200,
      statusText: 'OK',
      latencyMs: 35,
      server: 'cloudflare',
      meta: { title: 'سایت نمونه', description: 'توضیحات نمونه', ogImage: null },
      ssl: {
        valid: true,
        issuer: "Let's Encrypt",
        validFrom: '2026-01-01T00:00:00.000Z',
        validTo: '2026-04-01T00:00:00.000Z',
        daysRemaining: 45,
        error: null,
      },
      auditedAt: '2026-11-29T21:00:00.000Z',
      error: null,
    };

    const text = formatAuditReport(report, true, 'fa');
    assert.ok(text.includes('گزارش بررسی وب‌سایت'));
    assert.ok(text.includes('آنلاین (200 OK)'));
    assert.ok(text.includes('معتبر و امن'));
    assert.ok(text.includes('ساخته شده توسط رضا'));

    const kbFa = createAuditKeyboard('example.com', false, 'fa');
    assert.ok(kbFa.inline_keyboard[0].some((b) => b.text.includes('بررسی مجدد')));
    assert.ok(kbFa.inline_keyboard[0].some((b) => b.text.includes('پایش آپتایم')));

    const langKb = createLanguageKeyboard();
    assert.ok(langKb.inline_keyboard[0].some((b) => b.text.includes('English')));
    assert.ok(langKb.inline_keyboard[0].some((b) => b.text.includes('فارسی')));
  });
});
