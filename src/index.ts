import type { Bot } from 'grammy';
import config from './config/env.js';
import { getDatabase, closeDatabase } from './db/database.js';
import { startStatsServer, stopStatsServer } from './api/statsServer.js';
import { startMonitor, stopMonitor } from './services/monitor.js';
import { createBot } from './bot/bot.js';

let botInstance: Bot | null = null;
let isShuttingDown = false;

function printBanner(): void {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   🚀 Web Audit & Uptime Monitor Bot (TypeScript / Node 20+)   ║
║             Portfolio Showcase Engine by Reza                 ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
  `);
}

/**
 * Main application bootstrap function.
 */
async function main(): Promise<void> {
  printBanner();

  console.log('📦 [Database] Initializing SQLite database...');
  getDatabase();
  console.log(`✅ [Database] Connected to ${config.databasePath}`);

  console.log('🌐 [Stats API] Starting lightweight HTTP metrics server...');
  await startStatsServer(config.port);

  if (!config.botToken || config.botToken.includes('ReplaceWithYourOwn')) {
    console.warn(`
⚠️  [Bot Warning] No valid BOT_TOKEN provided in .env!
    • The Stats API is running at: http://localhost:${config.port}/api/stats
    • SQLite database is initialized and ready.
    • To activate Telegram Bot & Uptime Monitor:
      1. Open Telegram and talk to @BotFather to get your token.
      2. Paste your token into .env: BOT_TOKEN=your_token_here
      3. Restart the service.
    `);
    return;
  }

  console.log('🤖 [Telegram Bot] Initializing grammY bot...');
  botInstance = createBot(config.botToken);

  console.log('⏱ [Monitor] Registering background uptime monitoring service...');
  startMonitor(botInstance);

  console.log('🚀 [Telegram Bot] Starting Long Polling...');
  void botInstance.start({
    drop_pending_updates: true,
    onStart: (botInfo) => {
      console.log(`✅ [Telegram Bot] Successfully started as @${botInfo.username}`);
      void botInstance?.api
        .setMyCommands([
          { command: 'start', description: 'Start bot & show welcome guide' },
          { command: 'list', description: 'Manage monitored websites' },
          { command: 'ssl', description: 'Inspect SSL/TLS certificate' },
          { command: 'history', description: 'View recent audit history' },
          { command: 'stats', description: 'View personal & global stats' },
          { command: 'lang', description: 'Switch language (EN / فارسی)' },
          { command: 'help', description: 'Show usage guide' },
        ])
        .catch((err) => console.warn('⚠️ Could not register command menu:', err));
      console.log('📡 [System Ready] Bot is actively listening for audits and monitoring alerts.');
    },
  });
}

/**
 * Handles graceful shutdown for all active sub-systems.
 */
async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n🛑 [Shutdown] Received ${signal}. Commencing graceful teardown...`);

  try {
    if (botInstance) {
      console.log('🤖 [Telegram Bot] Stopping polling listener...');
      await botInstance.stop();
      console.log('✅ [Telegram Bot] Polling stopped.');
    }

    console.log('⏱ [Monitor] Stopping scheduled cron tasks...');
    stopMonitor();

    console.log('🌐 [Stats API] Stopping HTTP server...');
    await stopStatsServer();

    console.log('📦 [Database] Closing SQLite connection...');
    closeDatabase();
    console.log('✅ [Database] Closed cleanly.');

    console.log('👋 [Shutdown] Graceful exit complete. Goodbye!');
    process.exit(0);
  } catch (err) {
    console.error('❌ [Shutdown Error] Error during shutdown:', err);
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

process.on('uncaughtException', (err: Error) => {
  console.error('💥 [Uncaught Exception]:', err);
});

process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  console.error('💥 [Unhandled Rejection] at:', promise, 'reason:', reason);
});

main().catch((err) => {
  console.error('💥 [Fatal Boot Error]:', err);
  process.exit(1);
});
