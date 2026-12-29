import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { startStatsServer, stopStatsServer } from '../src/api/statsServer.js';
import { getDatabase, closeDatabase } from '../src/db/database.js';

const TEST_PORT = 3199;

describe('Stats API Server', () => {
  before(async () => {
    getDatabase('./data/test_stats_bot.db');
    await startStatsServer(TEST_PORT);
  });

  after(async () => {
    await stopStatsServer();
    closeDatabase();
  });

  it('GET /api/stats should return JSON with metrics and CORS headers', async () => {
    const res = await fetch(`http://127.0.0.1:${TEST_PORT}/api/stats`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('access-control-allow-origin'), '*');
    assert.ok(res.headers.get('content-type')?.includes('application/json'));

    const json = (await res.json()) as {
      status: string;
      totalAudits: number;
      activeMonitors: number;
      pausedMonitors: number;
      avgLatencyMs: number;
      uptimeSeconds: number;
      timestamp: string;
    };
    assert.strictEqual(json.status, 'online');
    assert.strictEqual(typeof json.totalAudits, 'number');
    assert.strictEqual(typeof json.activeMonitors, 'number');
    assert.strictEqual(typeof json.pausedMonitors, 'number');
    assert.strictEqual(typeof json.avgLatencyMs, 'number');
    assert.strictEqual(typeof json.uptimeSeconds, 'number');
    assert.ok(json.timestamp);
  });

  it('OPTIONS /api/stats should handle CORS preflight', async () => {
    const res = await fetch(`http://127.0.0.1:${TEST_PORT}/api/stats`, {
      method: 'OPTIONS',
    });
    assert.strictEqual(res.status, 204);
    assert.strictEqual(res.headers.get('access-control-allow-origin'), '*');
    assert.ok(res.headers.get('access-control-allow-methods')?.includes('GET'));
  });

  it('GET /health and /api/health should return 200 OK', async () => {
    const res = await fetch(`http://127.0.0.1:${TEST_PORT}/health`);
    assert.strictEqual(res.status, 200);
    const data = (await res.json()) as { status: string };
    assert.strictEqual(data.status, 'ok');

    const res2 = await fetch(`http://127.0.0.1:${TEST_PORT}/api/health`);
    assert.strictEqual(res2.status, 200);
  });

  it('GET /unknown should return 404', async () => {
    const res = await fetch(`http://127.0.0.1:${TEST_PORT}/unknown`);
    assert.strictEqual(res.status, 404);
  });
});
