import http, { type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import config from '../config/env.js';
import { getStats } from '../db/database.js';

let serverInstance: Server | null = null;
const processStartTime = Date.now();

/**
 * Handles incoming HTTP requests for the stats API.
 */
function handleRequest(req: IncomingMessage, res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  if (req.method === 'GET' && pathname === '/api/stats') {
    try {
      const stats = getStats();
      const uptimeSeconds = Math.floor((Date.now() - processStartTime) / 1000);

      const payload = {
        status: 'online',
        totalAudits: stats.totalAudits,
        activeMonitors: stats.activeMonitors,
        pausedMonitors: stats.pausedMonitors,
        uniqueWebsitesMonitored: stats.uniqueWebsitesMonitored,
        avgLatencyMs: stats.avgLatencyMs,
        uptimeSeconds,
        timestamp: new Date().toISOString(),
      };

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload, null, 2));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('❌ [API Error] Failed to generate stats payload:', message);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Internal Server Error' }));
    }
    return;
  }

  if (
    req.method === 'GET' &&
    (pathname === '/health' || pathname === '/api/health' || pathname === '/')
  ) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ status: 'ok', service: 'web-audit-uptime-bot' }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Endpoint not found', path: pathname }));
}

/**
 * Starts the lightweight stats HTTP server.
 */
export function startStatsServer(port: number = config.port): Promise<Server> {
  return new Promise((resolve, reject) => {
    if (serverInstance) {
      console.log(`Stats server is already listening on port ${port}`);
      resolve(serverInstance);
      return;
    }

    serverInstance = http.createServer(handleRequest);

    serverInstance.on('error', (err: Error) => {
      console.error(`❌ [API Error] Stats server error on port ${port}:`, err.message);
      reject(err);
    });

    serverInstance.listen(port, '0.0.0.0', () => {
      console.log(`🚀 [API] Lightweight Stats API listening at http://localhost:${port}/api/stats`);
      resolve(serverInstance!);
    });
  });
}

/**
 * Closes the HTTP stats server gracefully.
 */
export function stopStatsServer(): Promise<void> {
  return new Promise((resolve) => {
    if (serverInstance) {
      serverInstance.close(() => {
        console.log('🛑 [API] Stats server closed.');
        serverInstance = null;
        resolve();
      });
    } else {
      resolve();
    }
  });
}
