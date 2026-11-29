import fs from 'node:fs';
import path from 'node:path';
import config from '../config/env.js';

let DatabaseDriver = null;

// Dynamically select the best SQLite engine:
// 1. In modern Node.js (v22.5+, v24+, v26+), native `node:sqlite` is built directly into Node.
//    This completely eliminates C++ compilation, node-gyp, and NODE_MODULE_VERSION ABI mismatches!
// 2. In older Node.js (v20), seamlessly fall back to `better-sqlite3`.
try {
  const nodeSqlite = await import('node:sqlite');
  if (nodeSqlite.DatabaseSync) {
    DatabaseDriver = class extends nodeSqlite.DatabaseSync {
      constructor(filePath) {
        super(filePath);
        // Add pragma helper method for 100% compatibility with better-sqlite3 API
        this.pragma = (statement) => this.exec(`PRAGMA ${statement}`);
      }
    };
  }
} catch {
  // Built-in node:sqlite not available in this Node runtime
}

if (!DatabaseDriver) {
  try {
    const betterSqliteModule = await import('better-sqlite3');
    DatabaseDriver = betterSqliteModule.default || betterSqliteModule;
  } catch (err) {
    throw new Error(
      `Failed to load SQLite driver. Neither built-in 'node:sqlite' nor 'better-sqlite3' could be loaded: ${err.message}`
    );
  }
}

let dbInstance = null;

/**
 * Ensures the database directory exists and returns an active SQLite connection.
 * @param {string} [customPath]
 * @returns {Database.Database}
 */
export function getDatabase(customPath = config.databasePath) {
  if (dbInstance) {
    return dbInstance;
  }

  const resolvedPath = path.resolve(customPath);
  const dir = path.dirname(resolvedPath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  dbInstance = new DatabaseDriver(resolvedPath);

  // Performance and integrity optimizations
  dbInstance.pragma('journal_mode = WAL');
  dbInstance.pragma('foreign_keys = ON');

  initSchema(dbInstance);

  return dbInstance;
}

/**
 * Initializes database tables and indices.
 * @param {Database.Database} db
 */
function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS monitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id TEXT NOT NULL,
      hostname TEXT NOT NULL,
      last_status TEXT CHECK(last_status IN ('UP', 'DOWN')) DEFAULT 'UP',
      last_checked_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(chat_id, hostname)
    );

    CREATE INDEX IF NOT EXISTS idx_monitors_chat_id ON monitors(chat_id);
    CREATE INDEX IF NOT EXISTS idx_monitors_hostname ON monitors(hostname);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id TEXT,
      hostname TEXT NOT NULL,
      latency_ms INTEGER NOT NULL,
      status_code INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_chat_id ON audit_logs(chat_id);

    CREATE TABLE IF NOT EXISTS user_settings (
      chat_id TEXT PRIMARY KEY,
      lang TEXT CHECK(lang IN ('en', 'fa')) DEFAULT 'en',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

/**
 * Adds a new website to monitor for a given chat_id.
 * @param {string|number} chatId
 * @param {string} hostname
 * @param {'UP'|'DOWN'} [initialStatus='UP']
 * @returns {{ id: number|bigint, changes: number }}
 */
export function addMonitor(chatId, hostname, initialStatus = 'UP') {
  const db = getDatabase();
  const normalizedHost = hostname.trim().toLowerCase();
  const stmt = db.prepare(`
    INSERT INTO monitors (chat_id, hostname, last_status, last_checked_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(chat_id, hostname) DO UPDATE SET
      last_status = excluded.last_status,
      last_checked_at = datetime('now')
  `);
  const result = stmt.run(String(chatId), normalizedHost, initialStatus);
  return { id: result.lastInsertRowid, changes: result.changes };
}

/**
 * Removes a monitor by ID and chat_id (securing against cross-user deletion).
 * @param {number|string} id
 * @param {string|number} chatId
 * @returns {boolean} True if removed, false otherwise
 */
export function removeMonitor(id, chatId) {
  const db = getDatabase();
  const stmt = db.prepare('DELETE FROM monitors WHERE id = ? AND chat_id = ?');
  const result = stmt.run(Number(id), String(chatId));
  return result.changes > 0;
}

/**
 * Removes a monitor by hostname and chat_id.
 * @param {string|number} chatId
 * @param {string} hostname
 * @returns {boolean} True if removed, false otherwise
 */
export function removeMonitorByHostname(chatId, hostname) {
  const db = getDatabase();
  const stmt = db.prepare('DELETE FROM monitors WHERE chat_id = ? AND hostname = ?');
  const result = stmt.run(String(chatId), hostname.trim().toLowerCase());
  return result.changes > 0;
}

/**
 * Lists all monitored websites for a specific user/chat.
 * @param {string|number} chatId
 * @returns {Array<{ id: number, chat_id: string, hostname: string, last_status: string, last_checked_at: string, created_at: string }>}
 */
export function getUserMonitors(chatId) {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM monitors WHERE chat_id = ? ORDER BY created_at DESC');
  return stmt.all(String(chatId));
}

/**
 * Counts how many monitors a user currently has.
 * @param {string|number} chatId
 * @returns {number}
 */
export function getUserMonitorCount(chatId) {
  const db = getDatabase();
  const stmt = db.prepare('SELECT COUNT(*) as count FROM monitors WHERE chat_id = ?');
  const row = stmt.get(String(chatId));
  return row ? row.count : 0;
}

/**
 * Checks if a specific hostname is already monitored by a user.
 * @param {string|number} chatId
 * @param {string} hostname
 * @returns {boolean}
 */
export function isHostnameMonitoredByUser(chatId, hostname) {
  const db = getDatabase();
  const stmt = db.prepare('SELECT id FROM monitors WHERE chat_id = ? AND hostname = ? LIMIT 1');
  const row = stmt.get(String(chatId), hostname.trim().toLowerCase());
  return !!row;
}

/**
 * Retrieves all unique hostnames currently being monitored by any user.
 * @returns {string[]} List of distinct hostnames
 */
export function getUniqueMonitoredHostnames() {
  const db = getDatabase();
  const stmt = db.prepare('SELECT DISTINCT hostname FROM monitors');
  const rows = stmt.all();
  return rows.map((r) => r.hostname);
}

/**
 * Retrieves all subscribers for a given hostname.
 * @param {string} hostname
 * @returns {Array<{ id: number, chat_id: string, hostname: string, last_status: string }>}
 */
export function getMonitorsByHostname(hostname) {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM monitors WHERE hostname = ?');
  return stmt.all(hostname.trim().toLowerCase());
}

/**
 * Updates the latest status and checked time for all monitors of a hostname.
 * @param {string} hostname
 * @param {'UP'|'DOWN'} status
 * @param {string} [checkedAt] ISO string or SQLite datetime
 * @returns {number} Number of rows updated
 */
export function updateMonitorStatus(hostname, status, checkedAt = new Date().toISOString()) {
  const db = getDatabase();
  const stmt = db.prepare(`
    UPDATE monitors 
    SET last_status = ?, last_checked_at = ?
    WHERE hostname = ?
  `);
  const result = stmt.run(status, checkedAt, hostname.trim().toLowerCase());
  return result.changes;
}

/**
 * Inserts an audit record into the audit_logs table.
 * @param {{ chatId?: string|number|null, hostname: string, latencyMs: number, statusCode: number|null }} log
 */
export function logAudit({ chatId = null, hostname, latencyMs, statusCode = null }) {
  const db = getDatabase();
  const stmt = db.prepare(`
    INSERT INTO audit_logs (chat_id, hostname, latency_ms, status_code)
    VALUES (?, ?, ?, ?)
  `);
  stmt.run(chatId ? String(chatId) : null, hostname.trim().toLowerCase(), Math.round(latencyMs), statusCode);
}

/**
 * Aggregates live stats across the database.
 * @returns {{ totalAudits: number, activeMonitors: number, uniqueWebsitesMonitored: number }}
 */
export function getStats() {
  const db = getDatabase();
  const totalAuditsRow = db.prepare('SELECT COUNT(*) as count FROM audit_logs').get();
  const activeMonitorsRow = db.prepare('SELECT COUNT(*) as count FROM monitors').get();
  const uniqueHostsRow = db.prepare('SELECT COUNT(DISTINCT hostname) as count FROM monitors').get();

  return {
    totalAudits: totalAuditsRow ? totalAuditsRow.count : 0,
    activeMonitors: activeMonitorsRow ? activeMonitorsRow.count : 0,
    uniqueWebsitesMonitored: uniqueHostsRow ? uniqueHostsRow.count : 0,
  };
}

/**
 * Retrieves the preferred language for a given chat_id.
 * @param {string|number} chatId
 * @returns {'en'|'fa'}
 */
export function getUserLang(chatId) {
  if (!chatId) return 'en';
  const db = getDatabase();
  const row = db.prepare('SELECT lang FROM user_settings WHERE chat_id = ?').get(String(chatId));
  return row?.lang === 'fa' ? 'fa' : 'en';
}

/**
 * Persists the preferred language for a given chat_id.
 * @param {string|number} chatId
 * @param {'en'|'fa'} lang
 */
export function setUserLang(chatId, lang) {
  const normalizedLang = lang === 'fa' ? 'fa' : 'en';
  const db = getDatabase();
  db.prepare(`
    INSERT INTO user_settings (chat_id, lang, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(chat_id) DO UPDATE SET
      lang = excluded.lang,
      updated_at = datetime('now')
  `).run(String(chatId), normalizedLang);
}

/**
 * Closes the database instance gracefully.
 */
export function closeDatabase() {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (err) {
      console.error('Error closing database:', err.message);
    } finally {
      dbInstance = null;
    }
  }
}
