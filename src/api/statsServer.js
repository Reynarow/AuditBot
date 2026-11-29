import http from 'node:http';
import config from '../config/env.js';
import { getStats } from '../db/database.js';

let serverInstance = null;
const processStartTime = Date.now();

/**
 * Handles incoming HTTP requests for the stats API.
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 */
function handleRequest(req, res) {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  if (req.method === 'GET' && pathname === '/api/stats') {
    try {
      const stats = getStats();
      const uptimeSeconds = Math.floor((Date.now() - processStartTime) / 1000);

      const payload = {
        status: 'online',
        totalAudits: stats.totalAudits,
        activeMonitors: stats.activeMonitors,
        uniqueWebsitesMonitored: stats.uniqueWebsitesMonitored,
        uptimeSeconds,
        timestamp: new Date().toISOString(),
      };

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload, null, 2));
    } catch (err) {
      console.error('❌ [API Error] Failed to generate stats payload:', err.message);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Internal Server Error' }));
    }
    return;
  }

  // Basic Health Endpoint for monitoring/Docker health checks
  if (req.method === 'GET' && (pathname === '/health' || pathname === '/')) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ status: 'ok', service: 'web-audit-uptime-bot' }));
    return;
  }

  // Not Found
  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Endpoint not found', path: pathname }));
}

/**
 * Starts the lightweight stats HTTP server.
 * @param {number} [port=config.port]
 * @returns {Promise<http.Server>}
 */
export function startStatsServer(port = config.port) {
  return new Promise((resolve, reject) => {
    if (serverInstance) {
      console.log(`Stats server is already listening on port ${port}`);
      return resolve(serverInstance);
    }

    serverInstance = http.createServer(handleRequest);

    serverInstance.on('error', (err) => {
      console.error(`❌ [API Error] Stats server error on port ${port}:`, err.message);
      reject(err);
    });

    serverInstance.listen(port, '0.0.0.0', () => {
      console.log(`🚀 [API] Lightweight Stats API listening at http://localhost:${port}/api/stats`);
      resolve(serverInstance);
    });
  });
}

/**
 * Closes the HTTP stats server gracefully.
 * @returns {Promise<void>}
 */
export function stopStatsServer() {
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
