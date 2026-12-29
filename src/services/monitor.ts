import cron, { type ScheduledTask } from 'node-cron';
import type { Bot } from 'grammy';
import config from '../config/env.js';
import {
  getActiveMonitoredHostnames,
  getMonitorsByHostname,
  updateMonitorStatus,
  markSslAlertSent,
  getUserLang,
  type MonitorStatus,
} from '../db/database.js';
import { checkSSL } from './sslChecker.js';
import { t } from '../i18n/messages.js';

const SSL_ALERT_THRESHOLDS = [3, 7, 14];

/**
 * Escapes characters with special meaning in Telegram HTML mode.
 */
export function escapeHtml(text: string | null | undefined): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export interface PingResult {
  isUp: boolean;
  statusCode: number | null;
  latencyMs: number;
  error: string | null;
}

interface AlertDetails {
  previousStatus: MonitorStatus;
  statusCode: number | null;
  error: string | null;
  latencyMs: number;
}

let cronTask: ScheduledTask | null = null;
let isCheckRunning = false;

/**
 * Checks a single hostname using a HEAD request with fallback to GET.
 */
export async function pingWebsite(hostname: string): Promise<PingResult> {
  const url = `https://${hostname}`;
  const startTime = performance.now();
  const timeoutMs = config.requestTimeoutMs;

  const requestOptions: RequestInit = {
    headers: {
      'User-Agent': config.userAgent,
      Accept: '*/*',
    },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'follow',
  };

  try {
    let response: Response;
    try {
      response = await fetch(url, { ...requestOptions, method: 'HEAD' });
      if (response.status === 405 || response.status === 403) {
        response = await fetch(url, { ...requestOptions, method: 'GET' });
      }
    } catch {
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
    const errorObj = err instanceof Error ? err : new Error(String(err));
    const errorMessage =
      errorObj.name === 'TimeoutError'
        ? `Request timed out after ${timeoutMs}ms`
        : errorObj.message || 'Connection failed';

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
 */
export async function checkAllMonitors(bot?: Bot): Promise<void> {
  if (isCheckRunning) {
    console.log('⏳ [Monitor] Previous check cycle is still active. Skipping run.');
    return;
  }

  isCheckRunning = true;
  const cycleStart = Date.now();

  try {
    const hostnames = getActiveMonitoredHostnames();
    if (hostnames.length === 0) {
      return;
    }

    console.log(
      `🔍 [Monitor] Initiating health check for ${hostnames.length} unique active website(s)...`
    );

    const batchSize = 5;
    for (let i = 0; i < hostnames.length; i += batchSize) {
      const batch = hostnames.slice(i, i + batchSize);

      await Promise.allSettled(
        batch.map(async (hostname) => {
          try {
            const subscribers = getMonitorsByHostname(hostname).filter((s) => !s.is_paused);
            if (!subscribers.length) return;

            const [{ isUp, statusCode, error, latencyMs }, sslResult] = await Promise.all([
              pingWebsite(hostname),
              checkSSL(hostname, config.sslTimeoutMs).catch(() => null),
            ]);

            const newStatus: MonitorStatus = isUp ? 'UP' : 'DOWN';
            const timestamp = new Date().toISOString();

            const daysRemaining = sslResult?.daysRemaining ?? null;
            const sslThreshold =
              sslResult && daysRemaining !== null && daysRemaining >= 0
                ? SSL_ALERT_THRESHOLDS.find((th) => daysRemaining <= th) ?? null
                : null;

            for (const sub of subscribers) {
              const previousStatus: MonitorStatus = sub.last_status || 'UP';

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

              // Send SSL expiry alert once per threshold (14d, 7d, 3d)
              if (
                sslThreshold !== null &&
                (sub.last_ssl_alert_days === null || sslThreshold < sub.last_ssl_alert_days)
              ) {
                if (bot && bot.api && daysRemaining !== null) {
                  await sendSslExpiryAlert(
                    bot,
                    sub.chat_id,
                    hostname,
                    daysRemaining,
                    sslResult?.validTo ?? null
                  );
                }
                markSslAlertSent(sub.id, sslThreshold);
              } else if (
                sslResult?.valid &&
                daysRemaining !== null &&
                daysRemaining > 14 &&
                sub.last_ssl_alert_days !== null
              ) {
                // Certificate was renewed — reset alert flag
                markSslAlertSent(sub.id, null);
              }
            }

            updateMonitorStatus(hostname, newStatus, timestamp, latencyMs);
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error(`❌ [Monitor Error] Failed checking ${hostname}:`, message);
          }
        })
      );
    }

    const elapsed = Date.now() - cycleStart;
    console.log(`✅ [Monitor] Health check completed in ${elapsed}ms.`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('❌ [Monitor] Health check cycle encountered an error:', message);
  } finally {
    isCheckRunning = false;
  }
}

/**
 * Sends a localized Telegram notification when a monitored site goes DOWN or recovers UP.
 */
async function sendStatusAlert(
  bot: Bot,
  chatId: string,
  hostname: string,
  newStatus: MonitorStatus,
  details: AlertDetails
): Promise<void> {
  try {
    const timeString = new Date().toUTCString();
    const lang = getUserLang(chatId);
    const tr = t(lang);

    const message =
      newStatus === 'DOWN'
        ? tr.alerts.down(escapeHtml(hostname), escapeHtml(details.error), timeString)
        : tr.alerts.up(
            escapeHtml(hostname),
            details.statusCode,
            details.latencyMs,
            timeString
          );

    await bot.api.sendMessage(chatId, message, {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`⚠️ [Alert Error] Could not send notification to chat ${chatId}:`, message);
  }
}

/**
 * Sends a localized Telegram warning when a monitored site's SSL certificate is expiring soon.
 */
async function sendSslExpiryAlert(
  bot: Bot,
  chatId: string,
  hostname: string,
  daysRemaining: number,
  validTo: string | null
): Promise<void> {
  try {
    const lang = getUserLang(chatId);
    const tr = t(lang);
    const expiryDate = validTo ? validTo.split('T')[0] : 'N/A';

    const message = tr.alerts.sslExpiring(escapeHtml(hostname), daysRemaining, expiryDate);

    await bot.api.sendMessage(chatId, message, {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`⚠️ [SSL Alert Error] Could not send notification to chat ${chatId}:`, message);
  }
}

/**
 * Starts the recurring node-cron monitoring task.
 */
export function startMonitor(bot?: Bot): void {
  if (cronTask) {
    console.log('Monitor cron is already active.');
    return;
  }

  const schedule = config.cronSchedule;
  console.log(`⏱ [Scheduler] Starting uptime monitor cron with schedule: "${schedule}"`);

  cronTask = cron.schedule(schedule, () => {
    void checkAllMonitors(bot);
  });
}

/**
 * Stops the active cron monitoring task.
 */
export function stopMonitor(): void {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
    console.log('🛑 [Scheduler] Uptime monitor cron stopped.');
  }
}
