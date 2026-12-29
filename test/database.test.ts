import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import {
  getDatabase,
  addMonitor,
  removeMonitor,
  getUserMonitors,
  getUserMonitorCount,
  isHostnameMonitoredByUser,
  getUniqueMonitoredHostnames,
  getActiveMonitoredHostnames,
  toggleMonitorPause,
  updateMonitorStatus,
  markSslAlertSent,
  logAudit,
  getUserAuditHistory,
  getAuditSummary,
  getStats,
  getUserLang,
  setUserLang,
  closeDatabase,
} from '../src/db/database.js';

const TEST_DB_PATH = './data/test_bot.db';

describe('Database Layer (SQLite)', () => {
  before(() => {
    if (fs.existsSync(TEST_DB_PATH)) {
      fs.unlinkSync(TEST_DB_PATH);
    }
    getDatabase(TEST_DB_PATH);
  });

  after(() => {
    closeDatabase();
    if (fs.existsSync(TEST_DB_PATH)) {
      try {
        fs.unlinkSync(TEST_DB_PATH);
      } catch {}
    }
  });

  it('should initialize empty stats', () => {
    const stats = getStats();
    assert.strictEqual(stats.totalAudits, 0);
    assert.strictEqual(stats.activeMonitors, 0);
    assert.strictEqual(stats.uniqueWebsitesMonitored, 0);
  });

  it('should add and retrieve monitors for a user', () => {
    const chatId = '12345678';
    const result = addMonitor(chatId, 'example.com', 'UP');
    assert.ok(result.id);

    const monitors = getUserMonitors(chatId);
    assert.strictEqual(monitors.length, 1);
    assert.strictEqual(monitors[0].hostname, 'example.com');
    assert.strictEqual(monitors[0].last_status, 'UP');

    const count = getUserMonitorCount(chatId);
    assert.strictEqual(count, 1);

    const isMonitored = isHostnameMonitoredByUser(chatId, 'example.com');
    assert.strictEqual(isMonitored, true);
  });

  it('should handle conflict gracefully when adding the same monitor', () => {
    const chatId = '12345678';
    addMonitor(chatId, 'example.com', 'DOWN');

    const monitors = getUserMonitors(chatId);
    assert.strictEqual(monitors.length, 1);
    assert.strictEqual(monitors[0].last_status, 'DOWN');
  });

  it('should list unique monitored hostnames across multiple users', () => {
    addMonitor('user_1', 'site-a.com');
    addMonitor('user_2', 'site-a.com');
    addMonitor('user_3', 'site-b.com');

    const unique = getUniqueMonitoredHostnames();
    assert.ok(unique.includes('example.com'));
    assert.ok(unique.includes('site-a.com'));
    assert.ok(unique.includes('site-b.com'));
  });

  it('should update monitor status across all subscribers', () => {
    updateMonitorStatus('site-a.com', 'DOWN');
    const u1Monitors = getUserMonitors('user_1');
    const siteA = u1Monitors.find((m) => m.hostname === 'site-a.com');
    assert.strictEqual(siteA?.last_status, 'DOWN');
  });

  it('should log audits and update total audit stats', () => {
    logAudit({ chatId: '12345678', hostname: 'example.com', latencyMs: 120, statusCode: 200 });
    logAudit({ chatId: '99999999', hostname: 'site-b.com', latencyMs: 340, statusCode: 503 });

    const stats = getStats();
    assert.strictEqual(stats.totalAudits, 2);
  });

  it('should remove a monitor by id and chatId', () => {
    const chatId = 'user_1';
    const monitors = getUserMonitors(chatId);
    assert.ok(monitors.length > 0);

    const monitorId = monitors[0].id;
    const removed = removeMonitor(monitorId, chatId);
    assert.strictEqual(removed, true);

    const afterMonitors = getUserMonitors(chatId);
    assert.strictEqual(afterMonitors.length, monitors.length - 1);
  });

  it('should persist and retrieve user language preference', () => {
    const chatId = 'lang_user_1';
    assert.strictEqual(getUserLang(chatId), 'en');

    setUserLang(chatId, 'fa');
    assert.strictEqual(getUserLang(chatId), 'fa');

    setUserLang(chatId, 'en');
    assert.strictEqual(getUserLang(chatId), 'en');
  });

  it('should toggle pause/resume and exclude paused monitors from active list', () => {
    addMonitor('pause_user', 'paused-only.com', 'UP');
    const monitors = getUserMonitors('pause_user');
    const target = monitors.find((m) => m.hostname === 'paused-only.com');
    assert.ok(target);

    const paused = toggleMonitorPause(target.id, 'pause_user');
    assert.strictEqual(paused?.is_paused, 1);

    const activeHosts = getActiveMonitoredHostnames();
    assert.ok(!activeHosts.includes('paused-only.com'));

    markSslAlertSent(target.id, 14);
    const reloaded = getUserMonitors('pause_user').find((m) => m.id === target.id);
    assert.strictEqual(reloaded?.last_ssl_alert_days, 14);

    const resumed = toggleMonitorPause(target.id, 'pause_user');
    assert.strictEqual(resumed?.is_paused, 0);
    assert.ok(getActiveMonitoredHostnames().includes('paused-only.com'));
  });

  it('should return user audit history and aggregated latency summary', () => {
    logAudit({ chatId: 'hist_user', hostname: 'alpha.test', latencyMs: 100, statusCode: 200 });
    logAudit({ chatId: 'hist_user', hostname: 'alpha.test', latencyMs: 200, statusCode: 200 });
    logAudit({ chatId: 'hist_user', hostname: 'beta.test', latencyMs: 300, statusCode: 404 });

    const allHist = getUserAuditHistory('hist_user', undefined, 5);
    assert.strictEqual(allHist.length, 3);
    assert.strictEqual(allHist[0].hostname, 'beta.test');

    const alphaSummary = getAuditSummary('hist_user', 'alpha.test');
    assert.strictEqual(alphaSummary.count, 2);
    assert.strictEqual(alphaSummary.avgLatencyMs, 150);
    assert.strictEqual(alphaSummary.minLatencyMs, 100);
    assert.strictEqual(alphaSummary.maxLatencyMs, 200);
  });
});
