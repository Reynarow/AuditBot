import fs from 'node:fs';
import path from 'node:path';
import config from '../config/env.js';
import type { Language } from '../i18n/messages.js';

export type MonitorStatus = 'UP' | 'DOWN';

export interface MonitorRecord {
  id: number;
  chat_id: string;
  hostname: string;
  last_status: MonitorStatus;
  last_checked_at: string | null;
  last_latency_ms: number | null;
  is_paused: number;
  last_ssl_alert_days: number | null;
  created_at: string;
}

export interface AuditLogInput {
  chatId?: string | number | null;
  hostname: string;
  latencyMs: number;
  statusCode?: number | null;
}

export interface AuditLogRecord {
  id: number;
  chat_id: string | null;
  hostname: string;
  latency_ms: number;
  status_code: number | null;
  created_at: string;
}

export interface AuditSummary {
  count: number;
  avgLatencyMs: number | null;
  minLatencyMs: number | null;
  maxLatencyMs: number | null;
}

export interface BotStats {
  totalAudits: number;
  activeMonitors: number;
  pausedMonitors: number;
  uniqueWebsitesMonitored: number;
  avgLatencyMs: number;
}

interface StatementLike {
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
}

interface DatabaseLike {
  exec(sql: string): void;
  prepare(sql: string): StatementLike;
  pragma(statement: string): void;
  close(): void;
}

type DatabaseConstructor = new (filePath: string) => DatabaseLike;

let DatabaseDriver: DatabaseConstructor | null = null;

// Dynamically select the best SQLite engine:
// 1. In modern Node.js (v22.5+, v24+, v26+), native `node:sqlite` is built directly into Node.
// 2. In older Node.js (v20), seamlessly fall back to `better-sqlite3`.
try {
  const nodeSqlite = (await import('node:sqlite')) as unknown as {
    DatabaseSync?: new (filePath: string) => Omit<DatabaseLike, 'pragma'>;
  };
  if (nodeSqlite.DatabaseSync) {
    const NativeDatabaseSync = nodeSqlite.DatabaseSync;
    DatabaseDriver = class extends NativeDatabaseSync {
      pragma(statement: string): void {
        this.exec(`PRAGMA ${statement}`);
      }
    };
  }
} catch {
  // Built-in node:sqlite not available in this Node runtime
}

if (!DatabaseDriver) {
  try {
    const betterSqliteModule = await import('better-sqlite3');
    DatabaseDriver = (betterSqliteModule.default ||
      betterSqliteModule) as unknown as DatabaseConstructor;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Failed to load SQLite driver. Neither built-in 'node:sqlite' nor 'better-sqlite3' could be loaded: ${message}`
    );
  }
}

let dbInstance: DatabaseLike | null = null;

/**
 * Ensures the database directory exists and returns an active SQLite connection.
 */
export function getDatabase(customPath: string = config.databasePath): DatabaseLike {
  if (dbInstance) {
    return dbInstance;
  }

  const resolvedPath = path.resolve(customPath);
  const dir = path.dirname(resolvedPath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (!DatabaseDriver) {
    throw new Error('SQLite database driver is not initialized.');
  }

  dbInstance = new DatabaseDriver(resolvedPath);

  dbInstance.pragma('journal_mode = WAL');
  dbInstance.pragma('foreign_keys = ON');

  initSchema(dbInstance);

  return dbInstance;
}

/**
 * Safely adds a column to an existing table if it does not already exist.
 */
function ensureColumn(db: DatabaseLike, table: string, column: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  const exists = columns.some((c) => c.name === column);
  if (!exists) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

/**
 * Initializes database tables and indices.
 */
function initSchema(db: DatabaseLike): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS monitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id TEXT NOT NULL,
      hostname TEXT NOT NULL,
      last_status TEXT CHECK(last_status IN ('UP', 'DOWN')) DEFAULT 'UP',
      last_checked_at TEXT,
      last_latency_ms INTEGER,
      is_paused INTEGER DEFAULT 0,
      last_ssl_alert_days INTEGER,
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

  // Seamless migrations for databases created with earlier versions
  ensureColumn(db, 'monitors', 'last_latency_ms', 'INTEGER');
  ensureColumn(db, 'monitors', 'is_paused', 'INTEGER DEFAULT 0');
  ensureColumn(db, 'monitors', 'last_ssl_alert_days', 'INTEGER');
}

/**
 * Adds a new website to monitor for a given chat_id.
 */
export function addMonitor(
  chatId: string | number,
  hostname: string,
  initialStatus: MonitorStatus = 'UP'
): { id: number | bigint; changes: number | bigint } {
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
 */
export function removeMonitor(id: number | string, chatId: string | number): boolean {
  const db = getDatabase();
  const stmt = db.prepare('DELETE FROM monitors WHERE id = ? AND chat_id = ?');
  const result = stmt.run(Number(id), String(chatId));
  return Number(result.changes) > 0;
}

/**
 * Removes a monitor by hostname and chat_id.
 */
export function removeMonitorByHostname(chatId: string | number, hostname: string): boolean {
  const db = getDatabase();
  const stmt = db.prepare('DELETE FROM monitors WHERE chat_id = ? AND hostname = ?');
  const result = stmt.run(String(chatId), hostname.trim().toLowerCase());
  return Number(result.changes) > 0;
}

/**
 * Lists all monitored websites for a specific user/chat.
 */
export function getUserMonitors(chatId: string | number): MonitorRecord[] {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM monitors WHERE chat_id = ? ORDER BY created_at DESC');
  return stmt.all(String(chatId)) as MonitorRecord[];
}

/**
 * Counts how many monitors a user currently has.
 */
export function getUserMonitorCount(chatId: string | number): number {
  const db = getDatabase();
  const stmt = db.prepare('SELECT COUNT(*) as count FROM monitors WHERE chat_id = ?');
  const row = stmt.get(String(chatId)) as { count: number } | undefined;
  return row ? Number(row.count) : 0;
}

/**
 * Checks if a specific hostname is already monitored by a user.
 */
export function isHostnameMonitoredByUser(chatId: string | number, hostname: string): boolean {
  const db = getDatabase();
  const stmt = db.prepare('SELECT id FROM monitors WHERE chat_id = ? AND hostname = ? LIMIT 1');
  const row = stmt.get(String(chatId), hostname.trim().toLowerCase());
  return Boolean(row);
}

/**
 * Retrieves all unique hostnames currently being monitored by any user.
 */
export function getUniqueMonitoredHostnames(): string[] {
  const db = getDatabase();
  const stmt = db.prepare('SELECT DISTINCT hostname FROM monitors');
  const rows = stmt.all() as Array<{ hostname: string }>;
  return rows.map((r) => r.hostname);
}

/**
 * Retrieves all unique hostnames with at least one active (unpaused) monitor.
 */
export function getActiveMonitoredHostnames(): string[] {
  const db = getDatabase();
  const stmt = db.prepare(
    'SELECT DISTINCT hostname FROM monitors WHERE COALESCE(is_paused, 0) = 0'
  );
  const rows = stmt.all() as Array<{ hostname: string }>;
  return rows.map((r) => r.hostname);
}

/**
 * Retrieves a single monitor by ID and chat_id.
 */
export function getMonitorById(id: number | string, chatId: string | number): MonitorRecord | null {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM monitors WHERE id = ? AND chat_id = ? LIMIT 1');
  const row = stmt.get(Number(id), String(chatId)) as MonitorRecord | undefined;
  return row ?? null;
}

/**
 * Toggles the paused state of a monitor owned by chat_id.
 */
export function toggleMonitorPause(
  id: number | string,
  chatId: string | number
): MonitorRecord | null {
  const existing = getMonitorById(id, chatId);
  if (!existing) return null;

  const nextPaused = existing.is_paused ? 0 : 1;
  const db = getDatabase();
  db.prepare('UPDATE monitors SET is_paused = ? WHERE id = ? AND chat_id = ?').run(
    nextPaused,
    Number(id),
    String(chatId)
  );
  return { ...existing, is_paused: nextPaused };
}

/**
 * Records the last SSL expiry alert threshold sent for a monitor.
 */
export function markSslAlertSent(id: number, daysThreshold: number | null): void {
  const db = getDatabase();
  db.prepare('UPDATE monitors SET last_ssl_alert_days = ? WHERE id = ?').run(daysThreshold, id);
}

/**
 * Retrieves all subscribers for a given hostname.
 */
export function getMonitorsByHostname(hostname: string): MonitorRecord[] {
  const db = getDatabase();
  const stmt = db.prepare('SELECT * FROM monitors WHERE hostname = ?');
  return stmt.all(hostname.trim().toLowerCase()) as MonitorRecord[];
}

/**
 * Updates the latest status, latency, and checked time for all active monitors of a hostname.
 */
export function updateMonitorStatus(
  hostname: string,
  status: MonitorStatus,
  checkedAt: string = new Date().toISOString(),
  latencyMs: number | null = null
): number {
  const db = getDatabase();
  const stmt = db.prepare(`
    UPDATE monitors 
    SET last_status = ?, last_checked_at = ?, last_latency_ms = COALESCE(?, last_latency_ms)
    WHERE hostname = ? AND COALESCE(is_paused, 0) = 0
  `);
  const result = stmt.run(
    status,
    checkedAt,
    latencyMs !== null ? Math.round(latencyMs) : null,
    hostname.trim().toLowerCase()
  );
  return Number(result.changes);
}

/**
 * Inserts an audit record into the audit_logs table.
 */
export function logAudit({
  chatId = null,
  hostname,
  latencyMs,
  statusCode = null,
}: AuditLogInput): void {
  const db = getDatabase();
  const stmt = db.prepare(`
    INSERT INTO audit_logs (chat_id, hostname, latency_ms, status_code)
    VALUES (?, ?, ?, ?)
  `);
  stmt.run(
    chatId ? String(chatId) : null,
    hostname.trim().toLowerCase(),
    Math.round(latencyMs),
    statusCode
  );
}

/**
 * Retrieves recent audit history for a user, optionally filtered by hostname.
 */
export function getUserAuditHistory(
  chatId: string | number,
  hostname?: string,
  limitCount: number = 10
): AuditLogRecord[] {
  const db = getDatabase();
  if (hostname) {
    const stmt = db.prepare(`
      SELECT * FROM audit_logs
      WHERE chat_id = ? AND hostname = ?
      ORDER BY id DESC
      LIMIT ?
    `);
    return stmt.all(String(chatId), hostname.trim().toLowerCase(), limitCount) as AuditLogRecord[];
  }
  const stmt = db.prepare(`
    SELECT * FROM audit_logs
    WHERE chat_id = ?
    ORDER BY id DESC
    LIMIT ?
  `);
  return stmt.all(String(chatId), limitCount) as AuditLogRecord[];
}

/**
 * Computes aggregated latency stats for a user's audits (optionally for a single hostname).
 */
export function getAuditSummary(chatId: string | number, hostname?: string): AuditSummary {
  const db = getDatabase();
  const row = (
    hostname
      ? db
          .prepare(
            `SELECT COUNT(*) as count, AVG(latency_ms) as avg_ms, MIN(latency_ms) as min_ms, MAX(latency_ms) as max_ms
             FROM audit_logs WHERE chat_id = ? AND hostname = ?`
          )
          .get(String(chatId), hostname.trim().toLowerCase())
      : db
          .prepare(
            `SELECT COUNT(*) as count, AVG(latency_ms) as avg_ms, MIN(latency_ms) as min_ms, MAX(latency_ms) as max_ms
             FROM audit_logs WHERE chat_id = ?`
          )
          .get(String(chatId))
  ) as { count: number; avg_ms: number | null; min_ms: number | null; max_ms: number | null } | undefined;

  if (!row || Number(row.count) === 0) {
    return { count: 0, avgLatencyMs: null, minLatencyMs: null, maxLatencyMs: null };
  }

  return {
    count: Number(row.count),
    avgLatencyMs: row.avg_ms !== null ? Math.round(Number(row.avg_ms)) : null,
    minLatencyMs: row.min_ms !== null ? Math.round(Number(row.min_ms)) : null,
    maxLatencyMs: row.max_ms !== null ? Math.round(Number(row.max_ms)) : null,
  };
}

/**
 * Aggregates live stats across the database.
 */
export function getStats(): BotStats {
  const db = getDatabase();
  const totalAuditsRow = db.prepare('SELECT COUNT(*) as count FROM audit_logs').get() as
    | { count: number }
    | undefined;
  const activeMonitorsRow = db
    .prepare('SELECT COUNT(*) as count FROM monitors WHERE COALESCE(is_paused, 0) = 0')
    .get() as { count: number } | undefined;
  const pausedMonitorsRow = db
    .prepare('SELECT COUNT(*) as count FROM monitors WHERE COALESCE(is_paused, 0) = 1')
    .get() as { count: number } | undefined;
  const uniqueHostsRow = db.prepare('SELECT COUNT(DISTINCT hostname) as count FROM monitors').get() as
    | { count: number }
    | undefined;
  const avgLatencyRow = db.prepare('SELECT AVG(latency_ms) as avg_ms FROM audit_logs').get() as
    | { avg_ms: number | null }
    | undefined;

  return {
    totalAudits: totalAuditsRow ? Number(totalAuditsRow.count) : 0,
    activeMonitors: activeMonitorsRow ? Number(activeMonitorsRow.count) : 0,
    pausedMonitors: pausedMonitorsRow ? Number(pausedMonitorsRow.count) : 0,
    uniqueWebsitesMonitored: uniqueHostsRow ? Number(uniqueHostsRow.count) : 0,
    avgLatencyMs:
      avgLatencyRow && avgLatencyRow.avg_ms !== null
        ? Math.round(Number(avgLatencyRow.avg_ms))
        : 0,
  };
}

/**
 * Retrieves the preferred language for a given chat_id.
 */
export function getUserLang(chatId?: string | number | null): Language {
  if (!chatId) return 'en';
  const db = getDatabase();
  const row = db
    .prepare('SELECT lang FROM user_settings WHERE chat_id = ?')
    .get(String(chatId)) as { lang?: string } | undefined;
  return row?.lang === 'fa' ? 'fa' : 'en';
}

/**
 * Persists the preferred language for a given chat_id.
 */
export function setUserLang(chatId: string | number, lang: Language): void {
  const normalizedLang: Language = lang === 'fa' ? 'fa' : 'en';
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
export function closeDatabase(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('Error closing database:', message);
    } finally {
      dbInstance = null;
    }
  }
}
