import { Bot, InlineKeyboard, type Context } from 'grammy';
import { limit } from '@grammyjs/ratelimiter';
import config from '../config/env.js';
import { auditWebsite, normalizeUrl, type AuditReport } from '../services/auditor.js';
import { checkSSL } from '../services/sslChecker.js';
import {
  addMonitor,
  removeMonitor,
  toggleMonitorPause,
  getUserMonitors,
  getUserMonitorCount,
  isHostnameMonitoredByUser,
  logAudit,
  getUserAuditHistory,
  getAuditSummary,
  getStats,
  getUserLang,
  setUserLang,
} from '../db/database.js';
import { t, type Language } from '../i18n/messages.js';

/**
 * Escapes characters that have special meaning in Telegram Markdown (v1).
 */
export function escapeMarkdown(text: string | null | undefined): string {
  if (!text) return '';
  return String(text).replace(/([_*`\[])/g, '\\$1');
}

/**
 * Builds a styled Markdown report from the audit result object.
 */
export function formatAuditReport(
  report: AuditReport,
  isMonitored: boolean = false,
  lang: Language = 'en'
): string {
  const tr = t(lang);
  const r = tr.report;
  const host = escapeMarkdown(report.hostname);
  const statusEmoji = report.online ? '🟢' : '🔴';
  const statusLabel = report.online
    ? r.online(report.statusCode || 200, report.statusText || 'OK')
    : r.offline;

  let sslSection = '';
  if (report.ssl.valid) {
    const days = report.ssl.daysRemaining ?? 'N/A';
    const issuer = escapeMarkdown(report.ssl.issuer || 'Trusted CA');
    const validToDate = report.ssl.validTo ? report.ssl.validTo.split('T')[0] : 'N/A';
    sslSection =
      `${r.sslHeader}\n` +
      `${r.sslStatusValid}\n` +
      `${r.sslIssuer(issuer)}\n` +
      `${r.sslExpires(validToDate, days)}\n`;
  } else {
    const errorMsg = escapeMarkdown(report.ssl.error || 'Invalid or untrusted certificate');
    sslSection =
      `${r.sslHeader}\n` +
      `${r.sslStatusInvalid}\n` +
      `${r.sslDetails(errorMsg)}\n`;
  }

  const title = report.meta?.title ? escapeMarkdown(report.meta.title) : r.noneDetected;
  const desc = report.meta?.description
    ? escapeMarkdown(report.meta.description)
    : r.noneDetected;
  const hasNoindex = Boolean(report.meta?.robots && /noindex/i.test(report.meta.robots));
  const metaSection =
    `${r.metaHeader}\n` +
    `${r.metaTitle(title)}\n` +
    `${r.metaDesc(desc)}\n` +
    (hasNoindex ? `${r.metaRobotsNoindex}\n` : '');

  const sec = report.security;
  const secBadge = (present: boolean): string => (present ? '✅' : '❌');
  const securitySection =
    `${r.securityHeader}\n` +
    `  • HSTS: ${secBadge(sec.hsts)} | CSP: ${secBadge(sec.csp)}\n` +
    `  • X-Frame: ${secBadge(sec.xFrameOptions)} | X-Content-Type: ${secBadge(sec.xContentTypeOptions)} | Referrer: ${secBadge(sec.referrerPolicy)}\n`;

  const serverHeader = escapeMarkdown(report.server || 'Hidden / Cloudflare');
  const latency = report.latencyMs;
  const auditedAt = new Date(report.auditedAt).toUTCString();
  const monitorStatus = isMonitored ? r.uptimeWatchActive : '';
  const redirectNote =
    report.redirected && report.finalUrl && report.finalUrl !== report.url
      ? r.redirectedTo(escapeMarkdown(report.finalUrl))
      : '';

  return (
    `${r.header(host)}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `${r.scoreLabel(report.score.total, report.score.grade)}\n` +
    `${r.availability} ${statusEmoji} *${statusLabel}*\n` +
    `${r.latency} \`${latency}ms\`\n` +
    `${r.serverHeader} \`${serverHeader}\`${redirectNote}${monitorStatus}\n\n` +
    `${sslSection}\n` +
    `${securitySection}\n` +
    `${metaSection}\n` +
    `${r.auditedAt(auditedAt)}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `${tr.footer}`
  );
}

/**
 * Creates keyboard buttons for a specific audit report.
 */
export function createAuditKeyboard(
  hostname: string,
  isMonitored: boolean,
  lang: Language = 'en'
): InlineKeyboard {
  const tr = t(lang);
  const keyboard = new InlineKeyboard();

  keyboard.text(tr.buttons.recheck, `recheck:${hostname}`);

  if (isMonitored) {
    keyboard.text(tr.buttons.monitored, `monitored_info:${hostname}`);
  } else {
    keyboard.text(tr.buttons.monitorUptime, `monitor:${hostname}`);
  }

  return keyboard;
}

/**
 * Creates the language selection inline keyboard.
 */
export function createLanguageKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('🇺🇸 English', 'set_lang:en')
    .text('🇮🇷 فارسی', 'set_lang:fa');
}

/**
 * Initializes and configures the grammY bot instance.
 */
export function createBot(token: string = config.botToken): Bot {
  if (!token) {
    throw new Error('Telegram BOT_TOKEN is required to instantiate the bot.');
  }

  const bot = new Bot(token);

  // 1. Rate Limiting Middleware (5 requests per 10 seconds per user)
  bot.use(
    limit({
      timeFrame: 10000,
      limit: 5,
      onLimitExceeded: async (ctx) => {
        try {
          const lang = getUserLang(ctx.from?.id);
          const tr = t(lang);
          if (ctx.callbackQuery) {
            await ctx.answerCallbackQuery({
              text: tr.rateLimitAlert,
              show_alert: true,
            });
          } else {
            await ctx.reply(tr.rateLimit, { parse_mode: 'Markdown' });
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          console.error('Rate limit handler error:', message);
        }
      },
      keyGenerator: (ctx) => ctx.from?.id.toString() || 'anonymous',
    })
  );

  // 2. /start command (supports deep-linking, e.g. /start portfolio)
  bot.command('start', async (ctx) => {
    const lang = getUserLang(ctx.from?.id);
    const tr = t(lang);
    const startPayload = ctx.match?.trim().toLowerCase();
    const isPortfolioVisitor = startPayload === 'portfolio';
    const firstName = escapeMarkdown(
      ctx.from?.first_name || (lang === 'fa' ? 'دوست عزیز' : 'there')
    );

    const message = tr.startWelcome(firstName, isPortfolioVisitor);
    const keyboard = new InlineKeyboard().text(tr.btnChangeLanguage, 'open_lang_menu');

    await ctx.reply(message, {
      parse_mode: 'Markdown',
      reply_markup: keyboard,
      link_preview_options: { is_disabled: true },
    });
  });

  // 3. /lang command - Switch between English and Persian
  bot.command('lang', async (ctx) => {
    const lang = getUserLang(ctx.from?.id);
    const tr = t(lang);

    await ctx.reply(tr.chooseLanguageTitle, {
      parse_mode: 'Markdown',
      reply_markup: createLanguageKeyboard(),
    });
  });

  // 4. /help command
  bot.command('help', async (ctx) => {
    const lang = getUserLang(ctx.from?.id);
    const tr = t(lang);

    await ctx.reply(tr.helpText(config.maxMonitorsPerUser), {
      parse_mode: 'Markdown',
    });
  });

  // 5. /list command - Displays monitored websites with pause/resume, audit, and remove buttons
  bot.command('list', async (ctx) => {
    const lang = getUserLang(ctx.from?.id);
    await renderMonitorsList(ctx, false, lang);
  });

  // 5.1 /ssl <domain> command - Fast dedicated TLS/SSL certificate inspection
  bot.command('ssl', async (ctx) => {
    const lang = getUserLang(ctx.from?.id);
    const tr = t(lang);
    const arg = ctx.match?.trim();

    if (!arg) {
      await ctx.reply(tr.sslCmd.usage, { parse_mode: 'Markdown' });
      return;
    }

    let parsed;
    try {
      parsed = normalizeUrl(arg);
    } catch {
      await ctx.reply(tr.invalidUrl, { parse_mode: 'Markdown' });
      return;
    }

    const waitMsg = await ctx.reply(tr.sslCmd.checking(escapeMarkdown(parsed.hostname)), {
      parse_mode: 'Markdown',
    });

    const ssl = await checkSSL(parsed.hostname, config.sslTimeoutMs);
    const host = escapeMarkdown(parsed.hostname);
    let body: string;

    if (ssl.valid) {
      const issuer = escapeMarkdown(ssl.issuer || 'Trusted CA');
      const validFrom = ssl.validFrom ? ssl.validFrom.split('T')[0] : 'N/A';
      const validTo = ssl.validTo ? ssl.validTo.split('T')[0] : 'N/A';
      const days = ssl.daysRemaining ?? 'N/A';
      body =
        `${tr.sslCmd.reportTitle(host)}\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `${tr.report.sslStatusValid}\n` +
        `${tr.report.sslIssuer(issuer)}\n` +
        `${tr.sslCmd.validFrom(validFrom)}\n` +
        `${tr.report.sslExpires(validTo, days)}\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n${tr.footer}`;
    } else {
      body =
        `${tr.sslCmd.reportTitle(host)}\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `${tr.report.sslStatusInvalid}\n` +
        `${tr.report.sslDetails(escapeMarkdown(ssl.error || 'Invalid certificate'))}\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n${tr.footer}`;
    }

    await ctx.api.editMessageText(ctx.chat.id, waitMsg.message_id, body, {
      parse_mode: 'Markdown',
      link_preview_options: { is_disabled: true },
    });
  });

  // 5.2 /history [domain] command - Recent audit history and latency summary
  bot.command('history', async (ctx) => {
    const chatId = ctx.from?.id;
    if (!chatId) return;
    const lang = getUserLang(chatId);
    const tr = t(lang);
    const arg = ctx.match?.trim();

    let hostnameFilter: string | undefined;
    if (arg) {
      try {
        hostnameFilter = normalizeUrl(arg).hostname;
      } catch {
        await ctx.reply(tr.invalidUrl, { parse_mode: 'Markdown' });
        return;
      }
    }

    const records = getUserAuditHistory(chatId, hostnameFilter, 10);
    if (records.length === 0) {
      await ctx.reply(tr.historyCmd.empty(hostnameFilter), { parse_mode: 'Markdown' });
      return;
    }

    const summary = getAuditSummary(chatId, hostnameFilter);
    let text = tr.historyCmd.header(hostnameFilter);

    if (summary.count > 0 && summary.avgLatencyMs !== null) {
      text += tr.historyCmd.summary(
        summary.count,
        summary.avgLatencyMs,
        summary.minLatencyMs ?? 0,
        summary.maxLatencyMs ?? 0
      );
    }

    records.forEach((rec, idx) => {
      const code = rec.status_code ?? 'ERR';
      const icon = rec.status_code && rec.status_code >= 200 && rec.status_code < 400 ? '🟢' : '🔴';
      const dateShort = rec.created_at.replace('T', ' ').slice(0, 16);
      text += `${idx + 1}. ${icon} *${escapeMarkdown(rec.hostname)}* — \`${code}\` | \`${rec.latency_ms}ms\` _(${dateShort})_\n`;
    });

    text += `\n━━━━━━━━━━━━━━━━━━━━━━\n${tr.footer}`;
    await ctx.reply(text, {
      parse_mode: 'Markdown',
      link_preview_options: { is_disabled: true },
    });
  });

  // 5.3 /stats command - User & global telemetry
  bot.command('stats', async (ctx) => {
    const chatId = ctx.from?.id;
    if (!chatId) return;
    const lang = getUserLang(chatId);
    const tr = t(lang);
    const globalStats = getStats();
    const userSummary = getAuditSummary(chatId);
    const userMonitors = getUserMonitorCount(chatId);

    const text = tr.statsCmd.text({
      userAudits: userSummary.count,
      userMonitors,
      maxMonitors: config.maxMonitorsPerUser,
      totalAudits: globalStats.totalAudits,
      activeMonitors: globalStats.activeMonitors,
      pausedMonitors: globalStats.pausedMonitors,
      uniqueHosts: globalStats.uniqueWebsitesMonitored,
      avgLatencyMs: globalStats.avgLatencyMs,
    });

    await ctx.reply(text, { parse_mode: 'Markdown' });
  });

  // 6. Callback query handlers
  bot.on('callback_query:data', async (ctx) => {
    const data = ctx.callbackQuery.data;
    const chatId = ctx.from.id;
    let lang = getUserLang(chatId);
    let tr = t(lang);

    try {
      // 6.0 Language menu & switching
      if (data === 'open_lang_menu') {
        await ctx.answerCallbackQuery();
        await ctx.reply(tr.chooseLanguageTitle, {
          parse_mode: 'Markdown',
          reply_markup: createLanguageKeyboard(),
        });
        return;
      }

      if (data.startsWith('set_lang:')) {
        const selectedLang: Language =
          data.replace('set_lang:', '').trim() === 'fa' ? 'fa' : 'en';
        setUserLang(chatId, selectedLang);
        lang = selectedLang;
        tr = t(lang);

        await ctx.answerCallbackQuery({ text: tr.languageUpdatedAlert });

        const firstName = escapeMarkdown(
          ctx.from?.first_name || (lang === 'fa' ? 'دوست عزیز' : 'there')
        );
        const welcomeMsg = `${tr.languageUpdated}\n\n${tr.startWelcome(firstName, false)}`;
        const keyboard = new InlineKeyboard().text(tr.btnChangeLanguage, 'open_lang_menu');

        await ctx
          .editMessageText(welcomeMsg, {
            parse_mode: 'Markdown',
            reply_markup: keyboard,
            link_preview_options: { is_disabled: true },
          })
          .catch(() => {});
        return;
      }

      // 6.1 Recheck button: recheck:<hostname>
      if (data.startsWith('recheck:')) {
        const hostname = data.replace('recheck:', '').trim();
        await ctx.answerCallbackQuery({ text: tr.callbacks.rechecking(hostname) });

        const report = await auditWebsite(hostname);
        logAudit({
          chatId,
          hostname: report.hostname,
          latencyMs: report.latencyMs,
          statusCode: report.statusCode,
        });

        const isMonitored = isHostnameMonitoredByUser(chatId, report.hostname);
        const reportText = formatAuditReport(report, isMonitored, lang);
        const keyboard = createAuditKeyboard(report.hostname, isMonitored, lang);

        await ctx.editMessageText(reportText, {
          parse_mode: 'Markdown',
          reply_markup: keyboard,
          link_preview_options: { is_disabled: true },
        });
        return;
      }

      // 6.2 Monitor button: monitor:<hostname>
      if (data.startsWith('monitor:')) {
        const hostname = data.replace('monitor:', '').trim();
        const count = getUserMonitorCount(chatId);

        if (count >= config.maxMonitorsPerUser) {
          await ctx.answerCallbackQuery({
            text: tr.callbacks.limitReached(config.maxMonitorsPerUser),
            show_alert: true,
          });
          return;
        }

        if (isHostnameMonitoredByUser(chatId, hostname)) {
          await ctx.answerCallbackQuery({
            text: tr.callbacks.alreadyMonitored(hostname),
            show_alert: true,
          });
          return;
        }

        addMonitor(chatId, hostname, 'UP');
        await ctx.answerCallbackQuery({
          text: tr.callbacks.monitorAdded(hostname),
          show_alert: false,
        });

        const keyboard = createAuditKeyboard(hostname, true, lang);
        await ctx.editMessageReplyMarkup({ reply_markup: keyboard }).catch(() => {});
        return;
      }

      // 6.3 Informational tap on already monitored button
      if (data.startsWith('monitored_info:')) {
        const hostname = data.replace('monitored_info:', '').trim();
        await ctx.answerCallbackQuery({
          text: tr.callbacks.monitoredInfo(hostname),
          show_alert: true,
        });
        return;
      }

      // 6.4 Remove monitor button: unmonitor:<id>
      if (data.startsWith('unmonitor:')) {
        const id = data.replace('unmonitor:', '').trim();
        const removed = removeMonitor(id, chatId);

        await ctx.answerCallbackQuery({
          text: removed ? tr.callbacks.monitorRemoved : tr.callbacks.monitorNotFound,
        });

        await renderMonitorsList(ctx, true, lang);
        return;
      }

      // 6.4.1 Pause / Resume monitor button: toggle_pause:<id>
      if (data.startsWith('toggle_pause:')) {
        const id = data.replace('toggle_pause:', '').trim();
        const updated = toggleMonitorPause(id, chatId);

        if (!updated) {
          await ctx.answerCallbackQuery({ text: tr.callbacks.monitorNotFound });
        } else {
          await ctx.answerCallbackQuery({
            text: updated.is_paused
              ? tr.callbacks.monitorPaused(updated.hostname)
              : tr.callbacks.monitorResumed(updated.hostname),
          });
        }

        await renderMonitorsList(ctx, true, lang);
        return;
      }

      // 6.4.2 Audit Now button from /list: audit_now:<hostname>
      if (data.startsWith('audit_now:')) {
        const hostname = data.replace('audit_now:', '').trim();
        await ctx.answerCallbackQuery({ text: tr.callbacks.rechecking(hostname) });

        const report = await auditWebsite(hostname);
        logAudit({
          chatId,
          hostname: report.hostname,
          latencyMs: report.latencyMs,
          statusCode: report.statusCode,
        });

        const isMonitored = isHostnameMonitoredByUser(chatId, report.hostname);
        const reportText = formatAuditReport(report, isMonitored, lang);
        const keyboard = createAuditKeyboard(report.hostname, isMonitored, lang);

        await ctx.reply(reportText, {
          parse_mode: 'Markdown',
          reply_markup: keyboard,
          link_preview_options: { is_disabled: true },
        });
        return;
      }

      // 6.5 Refresh list button
      if (data === 'refresh_list') {
        await ctx.answerCallbackQuery({ text: tr.callbacks.listRefreshed });
        await renderMonitorsList(ctx, true, lang);
        return;
      }

      await ctx.answerCallbackQuery();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('Callback error:', message);
      await ctx.answerCallbackQuery({ text: tr.callbacks.genericError }).catch(() => {});
    }
  });

  // 7. Text message handler - Website Audit
  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text.trim();

    if (text.startsWith('/')) {
      return;
    }

    const lang = getUserLang(ctx.from?.id);
    const tr = t(lang);

    let parsed;
    try {
      parsed = normalizeUrl(text);
    } catch {
      await ctx.reply(tr.invalidUrl, { parse_mode: 'Markdown' });
      return;
    }

    const waitingMsg = await ctx.reply(tr.auditingWait(escapeMarkdown(parsed.hostname)), {
      parse_mode: 'Markdown',
    });

    try {
      const report = await auditWebsite(parsed.url);

      logAudit({
        chatId: ctx.chat.id,
        hostname: report.hostname,
        latencyMs: report.latencyMs,
        statusCode: report.statusCode,
      });

      const isMonitored = isHostnameMonitoredByUser(ctx.chat.id, report.hostname);
      const reportText = formatAuditReport(report, isMonitored, lang);
      const keyboard = createAuditKeyboard(report.hostname, isMonitored, lang);

      await ctx.api.editMessageText(ctx.chat.id, waitingMsg.message_id, reportText, {
        parse_mode: 'Markdown',
        reply_markup: keyboard,
        link_preview_options: { is_disabled: true },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`Error auditing ${parsed.hostname}:`, message);
      await ctx.api.editMessageText(
        ctx.chat.id,
        waitingMsg.message_id,
        tr.auditFailed(escapeMarkdown(parsed.hostname), escapeMarkdown(message)),
        { parse_mode: 'Markdown' }
      );
    }
  });

  // 8. Global Bot Error Handler
  bot.catch((err) => {
    const ctx = err.ctx;
    console.error(
      `❌ [grammY Error] Unhandled error while processing update ${ctx?.update?.update_id}:`
    );
    console.error(err.error);
  });

  return bot;
}

/**
 * Helper to display the list of active monitors with action buttons.
 */
async function renderMonitorsList(
  ctx: Context,
  isEdit: boolean = false,
  lang: Language = 'en'
): Promise<void> {
  const chatId = ctx.from?.id;
  if (!chatId) return;

  const tr = t(lang);
  const monitors = getUserMonitors(chatId);

  if (monitors.length === 0) {
    const emptyText = tr.list.empty(config.maxMonitorsPerUser);

    if (isEdit && ctx.callbackQuery) {
      await ctx.editMessageText(emptyText, { parse_mode: 'Markdown' }).catch(() => {});
    } else {
      await ctx.reply(emptyText, { parse_mode: 'Markdown' });
    }
    return;
  }

  let text = tr.list.header(monitors.length, config.maxMonitorsPerUser);
  const keyboard = new InlineKeyboard();

  monitors.forEach((m, idx) => {
    const statusIcon = m.is_paused
      ? tr.list.statusPaused
      : m.last_status === 'UP'
        ? tr.list.statusUp
        : tr.list.statusDown;
    const hostEscaped = escapeMarkdown(m.hostname);
    const checkedAt = m.last_checked_at
      ? new Date(m.last_checked_at).toUTCString()
      : tr.list.pendingCheck;
    const latencyLine =
      m.last_latency_ms !== null && m.last_latency_ms !== undefined
        ? `${tr.list.itemLatency(m.last_latency_ms)}\n`
        : '';

    text +=
      `${idx + 1}. *${hostEscaped}*\n` +
      `${tr.list.itemStatus(statusIcon)}\n` +
      latencyLine +
      `${tr.list.itemLastCheck(checkedAt)}\n\n`;

    keyboard
      .text(tr.buttons.auditNow(m.hostname), `audit_now:${m.hostname}`)
      .text(
        m.is_paused ? tr.buttons.resume(m.hostname) : tr.buttons.pause(m.hostname),
        `toggle_pause:${m.id}`
      )
      .text(tr.buttons.remove(m.hostname), `unmonitor:${m.id}`)
      .row();
  });

  keyboard.text(tr.buttons.refreshList, 'refresh_list');
  text += `━━━━━━━━━━━━━━━━━━━━━━\n${tr.footer}`;

  if (isEdit && ctx.callbackQuery) {
    await ctx
      .editMessageText(text, {
        parse_mode: 'Markdown',
        reply_markup: keyboard,
        link_preview_options: { is_disabled: true },
      })
      .catch(() => {});
  } else {
    await ctx.reply(text, {
      parse_mode: 'Markdown',
      reply_markup: keyboard,
      link_preview_options: { is_disabled: true },
    });
  }
}
