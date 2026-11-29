import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Ensure .env is loaded from the project root
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../');

dotenv.config({ path: path.join(rootDir, '.env') });

/**
 * Validates and normalizes environment variables.
 * Fails fast with clear error messages if critical variables are missing.
 */
function validateConfig() {
  const token = process.env.BOT_TOKEN?.trim();

  // If BOT_TOKEN is empty or the placeholder value from .env.example
  if (!token || token.includes('ReplaceWithYourOwn')) {
    // In production/running environment, BOT_TOKEN is mandatory for the Telegram Bot.
    // We provide a clear error message guiding the developer.
    if (process.env.NODE_ENV !== 'test') {
      console.warn(
        '⚠️ [Config Warning] BOT_TOKEN is not set or using placeholder. Please set a valid Telegram bot token in your .env file.'
      );
    }
  }

  const port = parseInt(process.env.PORT || '3000', 10);
  if (isNaN(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT specified in environment: "${process.env.PORT}". Must be between 1 and 65535.`);
  }

  const maxMonitors = parseInt(process.env.MAX_MONITORS_PER_USER || '5', 10);

  return {
    botToken: token || '',
    port,
    databasePath: process.env.DATABASE_PATH || './data/bot.db',
    cronSchedule: process.env.CRON_SCHEDULE || '*/5 * * * *',
    maxMonitorsPerUser: isNaN(maxMonitors) ? 5 : maxMonitors,
    requestTimeoutMs: parseInt(process.env.REQUEST_TIMEOUT_MS || '10000', 10),
    sslTimeoutMs: parseInt(process.env.SSL_TIMEOUT_MS || '5000', 10),
    userAgent:
      process.env.USER_AGENT ||
      'Mozilla/5.0 (compatible; WebAuditBot/1.0; +https://github.com/portfolio-showcase/web-audit-bot)',
    isTest: process.env.NODE_ENV === 'test',
  };
}

export const config = validateConfig();
export default config;
