import cron from 'node-cron';
import config from '../config/env.js';
import {
  getUniqueMonitoredHostnames,
  getMonitorsByHostname,
  updateMonitorStatus,
  getUserLang,
} from '../db/database.js';
import { t } from '../i18n/messages.js';

let cronTask = null;
let isCheckRunning = false;

/**
 * Checks a single hostname using a HEAD request with fallback to GET.
 * @param {string} hostname
 * @returns {Promise<{ isUp: boolean, statusCode: number|null, latencyMs: number, error: string|null }>}
 */
export async function pingWebsite(hostname) {
  const url = `https://${hostname}`;
  const startTime = performance.now();
  const timeoutMs = config.requestTimeoutMs;

  const requestOptions = {
    headers: {
      'User-Agent': config.userAgent,
      Accept: '*/*',
    },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'follow',
  };

  try {
    // 1. Try HEAD request first (fast & lightweight)
    let response;
    try {
      response = await fetch(url, { ...requestOptions, method: 'HEAD' });
      // If server rejects HEAD with 405 Method Not Allowed or 403 Forbidden, fallback to GET
      if (response.status === 405 || response.status === 403) {
        response = await fetch(url, { ...requestOptions, method: 'GET' });
      }
    } catch {
      // Network or socket failure on HEAD, attempt standard GET
      response = await fetch(url, { ...requestOptions, method: 'GET' });
    }

    const latencyMs = Math.round(performance.now() - startTime);
    const isUp = response.status >= 200 && response.status < 400;

    return {
      isUp,
      statusCode: response.status,
      latencyMs,
      error: isUp ? null : `HTTP status ${response.status} (${response.statusText})`,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startTime);
    const errorMessage =
      err.name === 'TimeoutError'
        ? `Request timed out after ${timeoutMs}ms`
        : err.message || 'Connection failed';

    return {
      isUp: false,
      statusCode: null,
      latencyMs,
      error: errorMessage,
    };
  }
}

/**
 * Checks all unique monitored hostnames, updates database status,
 * and sends alerts when status transitions (UP <-> DOWN).
 *
 * @param {import('grammy').Bot} [bot]
 */
export async function checkAllMonitors(bot) {
  if (isCheckRunning) {
    console.log('⏳ [Monitor] Previous check cycle is still active. Skipping run.');
    return;
  }

  isCheckRunning = true;
  const cycleStart = Date.now();

  try {
    const hostnames = getUniqueMonitoredHostnames();
    if (hostnames.length === 0) {
      return;
    }

    console.log(`🔍 [Monitor] Initiating health check for ${hostnames.length} unique website(s)...`);

    // Process hostnames in batches of 5 to balance speed and resource usage
    const batchSize = 5;
    for (let i = 0; i < hostnames.length; i += batchSize) {
      const batch = hostnames.slice(i, i + batchSize);

      await Promise.allSettled(
        batch.map(async (hostname) => {
          try {
            const subscribers = getMonitorsByHostname(hostname);
            if (!subscribers.length) return;

            const { isUp, statusCode, error, latencyMs } = await pingWebsite(hostname);
            const newStatus = isUp ? 'UP' : 'DOWN';
            const timestamp = new Date().toISOString();

            // Check if any subscriber experienced a status transition
            for (const sub of subscribers) {
              const previousStatus = sub.last_status || 'UP';

              if (previousStatus !== newStatus) {
                console.log(
                  `🔔 [Status Change] ${hostname}: ${previousStatus} -> ${newStatus} (chat: ${sub.chat_id})`
                );

                if (bot && bot.api) {
                  await sendStatusAlert(bot, sub.chat_id, hostname, newStatus, {
                    previousStatus,
                    statusCode,
                    error,
                    latencyMs,
                  });
                }
              }
            }

            // Update database record for all monitors on this hostname
            updateMonitorStatus(hostname, newStatus, timestamp);
          } catch (err) {
            console.error(`❌ [Monitor Error] Failed checking ${hostname}:`, err.message);
          }
        })
      );
    }

    const elapsed = Date.now() - cycleStart;
    console.log(`✅ [Monitor] Health check completed in ${elapsed}ms.`);
  } catch (err) {
    console.error('❌ [Monitor] Health check cycle encountered an error:', err.message);
  } finally {
    isCheckRunning = false;
  }
}

/**
 * Sends a Telegram notification when a monitored site goes DOWN or recovers UP.
 *
 * @param {import('grammy').Bot} bot
 * @param {string} chatId
 * @param {string} hostname
 * @param {'UP'|'DOWN'} newStatus
 * @param {object} details
 */
async function sendStatusAlert(bot, chatId, hostname, newStatus, details) {
  try {
    const timeString = new Date().toUTCString();
    const lang = getUserLang(chatId);
    const tr = t(lang);

    const message =
      newStatus === 'DOWN'
        ? tr.alerts.down(hostname, details.error, timeString)
        : tr.alerts.up(hostname, details.statusCode, details.latencyMs, timeString);

    await bot.api.sendMessage(chatId, message, {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
    });
  } catch (err) {
    console.error(`⚠️ [Alert Error] Could not send notification to chat ${chatId}:`, err.message);
  }
}

/**
 * Starts the recurring node-cron monitoring task.
 * @param {import('grammy').Bot} [bot]
 */
export function startMonitor(bot) {
  if (cronTask) {
    console.log('Monitor cron is already active.');
    return;
  }

  const schedule = config.cronSchedule;
  console.log(`⏱ [Scheduler] Starting uptime monitor cron with schedule: "${schedule}"`);

  cronTask = cron.schedule(schedule, () => {
    checkAllMonitors(bot);
  });
}

/**
 * Stops the active cron monitoring task.
 */
export function stopMonitor() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
    console.log('🛑 [Scheduler] Uptime monitor cron stopped.');
  }
}
