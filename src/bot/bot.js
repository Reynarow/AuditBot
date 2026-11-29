import { Bot, InlineKeyboard } from 'grammy';
import { limit } from '@grammyjs/ratelimiter';
import config from '../config/env.js';
import { auditWebsite, normalizeUrl } from '../services/auditor.js';
import {
  addMonitor,
  removeMonitor,
  getUserMonitors,
  getUserMonitorCount,
  isHostnameMonitoredByUser,
  logAudit,
  getUserLang,
  setUserLang,
} from '../db/database.js';
import { t } from '../i18n/messages.js';

/**
 * Escapes characters that have special meaning in Telegram Markdown (v1).
 * @param {string} text
 * @returns {string}
 */
export function escapeMarkdown(text) {
  if (!text) return '';
  return String(text).replace(/([_*`\[])/g, '\\$1');
}

/**
 * Builds a styled Markdown report from the audit result object.
 * @param {Awaited<ReturnType<typeof auditWebsite>>} report
 * @param {boolean} [isMonitored=false]
 * @param {'en'|'fa'} [lang='en']
 * @returns {string}
 */
export function formatAuditReport(report, isMonitored = false, lang = 'en') {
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
  const desc = report.meta?.description ? escapeMarkdown(report.meta.description) : r.noneDetected;
  const metaSection =
    `${r.metaHeader}\n` +
    `${r.metaTitle(title)}\n` +
    `${r.metaDesc(desc)}\n`;

  const serverHeader = escapeMarkdown(report.server || 'Hidden / Cloudflare');
  const latency = report.latencyMs;
  const auditedAt = new Date(report.auditedAt).toUTCString();
  const monitorStatus = isMonitored ? r.uptimeWatchActive : '';

  return (
    `${r.header(host)}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `${r.availability} ${statusEmoji} *${statusLabel}*\n` +
    `${r.latency} \`${latency}ms\`\n` +
    `${r.serverHeader} \`${serverHeader}\`${monitorStatus}\n\n` +
    `${sslSection}\n` +
    `${metaSection}\n` +
    `${r.auditedAt(auditedAt)}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `${tr.footer}`
  );
}

/**
 * Creates keyboard buttons for a specific audit report.
 * @param {string} hostname
 * @param {boolean} isMonitored
 * @param {'en'|'fa'} [lang='en']
 * @returns {InlineKeyboard}
 */
export function createAuditKeyboard(hostname, isMonitored, lang = 'en') {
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
 * @returns {InlineKeyboard}
 */
export function createLanguageKeyboard() {
  return new InlineKeyboard()
    .text('🇺🇸 English', 'set_lang:en')
    .text('🇮🇷 فارسی', 'set_lang:fa');
}

/**
 * Initializes and configures the grammY bot instance.
 * @param {string} [token=config.botToken]
 * @returns {Bot}
 */
export function createBot(token = config.botToken) {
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
          console.error('Rate limit handler error:', err.message);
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
    const firstName = escapeMarkdown(ctx.from?.first_name || (lang === 'fa' ? 'دوست عزیز' : 'there'));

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

  // 5. /list command - Displays monitored websites with remove buttons
  bot.command('list', async (ctx) => {
    const lang = getUserLang(ctx.from?.id);
    await renderMonitorsList(ctx, false, lang);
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
        const selectedLang = data.replace('set_lang:', '').trim() === 'fa' ? 'fa' : 'en';
        setUserLang(chatId, selectedLang);
        lang = selectedLang;
        tr = t(lang);

        await ctx.answerCallbackQuery({ text: tr.languageUpdatedAlert });

        const firstName = escapeMarkdown(ctx.from?.first_name || (lang === 'fa' ? 'دوست عزیز' : 'there'));
        const welcomeMsg = `${tr.languageUpdated}\n\n${tr.startWelcome(firstName, false)}`;
        const keyboard = new InlineKeyboard().text(tr.btnChangeLanguage, 'open_lang_menu');

        await ctx.editMessageText(welcomeMsg, {
          parse_mode: 'Markdown',
          reply_markup: keyboard,
          link_preview_options: { is_disabled: true },
        }).catch(() => {});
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

      // 6.5 Refresh list button
      if (data === 'refresh_list') {
        await ctx.answerCallbackQuery({ text: tr.callbacks.listRefreshed });
        await renderMonitorsList(ctx, true, lang);
        return;
      }

      await ctx.answerCallbackQuery();
    } catch (err) {
      console.error('Callback error:', err.message);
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

    const waitingMsg = await ctx.reply(
      tr.auditingWait(escapeMarkdown(parsed.hostname)),
      { parse_mode: 'Markdown' }
    );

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
      console.error(`Error auditing ${parsed.hostname}:`, err.message);
      await ctx.api.editMessageText(
        ctx.chat.id,
        waitingMsg.message_id,
        tr.auditFailed(escapeMarkdown(parsed.hostname), escapeMarkdown(err.message)),
        { parse_mode: 'Markdown' }
      );
    }
  });

  // 8. Global Bot Error Handler
  bot.catch((err) => {
    const ctx = err.ctx;
    console.error(`❌ [grammY Error] Unhandled error while processing update ${ctx?.update?.update_id}:`);
    console.error(err.error);
  });

  return bot;
}

/**
 * Helper to display the list of active monitors with action buttons.
 * @param {import('grammy').Context} ctx
 * @param {boolean} [isEdit=false]
 * @param {'en'|'fa'} [lang='en']
 */
async function renderMonitorsList(ctx, isEdit = false, lang = 'en') {
  const chatId = ctx.from?.id;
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
    const statusIcon = m.last_status === 'UP' ? tr.list.statusUp : tr.list.statusDown;
    const hostEscaped = escapeMarkdown(m.hostname);
    const checkedAt = m.last_checked_at
      ? new Date(m.last_checked_at).toUTCString()
      : tr.list.pendingCheck;

    text +=
      `${idx + 1}. *${hostEscaped}*\n` +
      `${tr.list.itemStatus(statusIcon)}\n` +
      `${tr.list.itemLastCheck(checkedAt)}\n\n`;

    keyboard.text(tr.buttons.remove(m.hostname), `unmonitor:${m.id}`).row();
  });

  keyboard.text(tr.buttons.refreshList, 'refresh_list');
  text += `━━━━━━━━━━━━━━━━━━━━━━\n${tr.footer}`;

  if (isEdit && ctx.callbackQuery) {
    await ctx.editMessageText(text, {
      parse_mode: 'Markdown',
      reply_markup: keyboard,
      link_preview_options: { is_disabled: true },
    }).catch(() => {});
  } else {
    await ctx.reply(text, {
      parse_mode: 'Markdown',
      reply_markup: keyboard,
      link_preview_options: { is_disabled: true },
    });
  }
}
