/**
 * Bilingual (English & Persian/Farsi) localization dictionary.
 */
export type Language = 'en' | 'fa';

export interface TranslationSchema {
  footer: string;
  rateLimit: string;
  rateLimitAlert: string;
  chooseLanguageTitle: string;
  languageUpdated: string;
  languageUpdatedAlert: string;
  btnEnglish: string;
  btnPersian: string;
  btnChangeLanguage: string;
  startWelcome: (name: string, isPortfolio: boolean) => string;
  helpText: (maxMonitors: number) => string;
  invalidUrl: string;
  auditingWait: (host: string) => string;
  auditFailed: (host: string, errMsg: string) => string;
  report: {
    header: (host: string) => string;
    availability: string;
    online: (code: number, text: string) => string;
    offline: string;
    latency: string;
    serverHeader: string;
    scoreLabel: (total: number, grade: string) => string;
    redirectedTo: (url: string) => string;
    uptimeWatchActive: string;
    securityHeader: string;
    sslHeader: string;
    sslStatusValid: string;
    sslStatusInvalid: string;
    sslIssuer: (issuer: string) => string;
    sslExpires: (date: string, days: number | string) => string;
    sslDetails: (err: string) => string;
    metaHeader: string;
    metaTitle: (t: string) => string;
    metaDesc: (d: string) => string;
    metaRobotsNoindex: string;
    noneDetected: string;
    auditedAt: (date: string) => string;
  };
  sslCmd: {
    usage: string;
    checking: (host: string) => string;
    reportTitle: (host: string) => string;
    validFrom: (date: string) => string;
  };
  historyCmd: {
    empty: (host?: string) => string;
    header: (host?: string) => string;
    summary: (count: number, avg: number, min: number, max: number) => string;
  };
  statsCmd: {
    text: (data: {
      userAudits: number;
      userMonitors: number;
      maxMonitors: number;
      totalAudits: number;
      activeMonitors: number;
      pausedMonitors: number;
      uniqueHosts: number;
      avgLatencyMs: number;
    }) => string;
  };
  buttons: {
    recheck: string;
    monitored: string;
    monitorUptime: string;
    remove: (host: string) => string;
    pause: (host: string) => string;
    resume: (host: string) => string;
    auditNow: (host: string) => string;
    refreshList: string;
  };
  callbacks: {
    rechecking: (host: string) => string;
    limitReached: (max: number) => string;
    alreadyMonitored: (host: string) => string;
    monitorAdded: (host: string) => string;
    monitoredInfo: (host: string) => string;
    monitorRemoved: string;
    monitorPaused: (host: string) => string;
    monitorResumed: (host: string) => string;
    monitorNotFound: string;
    listRefreshed: string;
    genericError: string;
  };
  list: {
    empty: (max: number) => string;
    header: (count: number, max: number) => string;
    statusUp: string;
    statusDown: string;
    statusPaused: string;
    pendingCheck: string;
    itemStatus: (icon: string) => string;
    itemLatency: (ms: number) => string;
    itemLastCheck: (time: string) => string;
  };
  alerts: {
    down: (hostname: string, error: string | null, timeString: string) => string;
    up: (
      hostname: string,
      statusCode: number | null,
      latencyMs: number,
      timeString: string
    ) => string;
    sslExpiring: (hostname: string, daysRemaining: number, expiryDate: string) => string;
  };
}

export const messages: Record<Language, TranslationSchema> = {
  en: {
    footer: '💼 _Built by Reza | Web Audit & Uptime Bot_',
    rateLimit: '⚠️ *Rate limit exceeded.* Please slow down and try again in a few seconds.',
    rateLimitAlert: '⚠️ Rate limit reached. Please wait a few seconds.',
    chooseLanguageTitle:
      '🌐 *Choose your preferred language:*\nلطفاً زبان مورد نظر خود را انتخاب کنید:',
    languageUpdated: '✅ Language changed to *English* 🇺🇸',
    languageUpdatedAlert: '✅ Language set to English!',
    btnEnglish: '🇺🇸 English',
    btnPersian: '🇮🇷 فارسی',
    btnChangeLanguage: '🌐 فارسی / English',

    startWelcome: (name, isPortfolio) => {
      let msg = `👋 *Hello ${name}!* Welcome to *Web Audit & Uptime Monitor Bot*.\n\n`;
      if (isPortfolio) {
        msg +=
          `🌟 *Welcome from my Portfolio Showcase!* Thanks for stopping by.\n` +
          `This bot is a live demonstration of a resilient, production-grade microservice architecture.\n\n`;
      }
      msg +=
        `⚡ *What this bot does:*\n` +
        `• *Instant Web Audit:* Send any domain or URL to inspect HTTP status, server headers, latency, SEO tags, and OpenGraph metadata.\n` +
        `• *SSL / TLS Diagnostics:* Inspect peer certificates, issuer, validity period, and expiration alerts.\n` +
        `• *Automated Uptime Watchdog:* Monitor up to 5 sites 24/7 with instant Telegram push alerts when outages happen.\n` +
        `• *Live Stats API:* Serves real-time telemetry to portfolio dashboards via \`GET /api/stats\`.\n\n` +
        `🚀 *Getting Started:*\n` +
        `Simply send a domain like:\n` +
        `👉 \`github.com\` or \`https://stripe.com\`\n\n` +
        `📋 *Commands:*\n` +
        `• /list - View, pause, or remove monitored sites\n` +
        `• /ssl \`domain\` - Quick SSL/TLS certificate check\n` +
        `• /history \`[domain]\` - Recent audit history & latency stats\n` +
        `• /stats - Your usage & global bot telemetry\n` +
        `• /lang - Switch language (English / فارسی)\n` +
        `• /help - Usage guide and command list\n\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `💼 _Built by Reza | Web Audit & Uptime Bot_`;
      return msg;
    },

    helpText: (maxMonitors) =>
      `📖 *Web Audit & Uptime Bot Guide*\n\n` +
      `1️⃣ *Auditing a Website:*\n` +
      `Type any website URL or domain (e.g. \`google.com\`, \`https://vercel.com\`). The bot will immediately measure latency, check SSL certificates, and parse SEO metadata.\n\n` +
      `2️⃣ *Monitoring Uptime:*\n` +
      `After an audit, click the *"🔔 Monitor Uptime"* button. The bot will automatically check your site every 5 minutes and immediately notify you if it goes down or recovers.\n\n` +
      `3️⃣ *Managing Subscriptions:*\n` +
      `Use /list to inspect all websites you are monitoring and remove any you no longer need (up to ${maxMonitors} sites allowed per user).\n\n` +
      `4️⃣ *Language Settings:*\n` +
      `Use /lang to switch between English and Persian (فارسی) anytime.\n\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `💼 _Built by Reza | Web Audit & Uptime Bot_`,

    invalidUrl:
      `❌ *Invalid URL or Domain*\n\n` +
      `Please provide a valid domain name or website URL, e.g.:\n` +
      `• \`example.com\`\n` +
      `• \`https://portfolio.dev\`\n` +
      `• \`sub.domain.org/path\``,

    auditingWait: (host) =>
      `⏳ *Auditing website:* \`${host}\`...\n_Measuring latency, testing SSL certificate, and parsing metadata..._`,

    auditFailed: (host, errMsg) =>
      `❌ *Audit Failed*\n\nCould not audit \`${host}\`.\nError: ${errMsg}`,

    report: {
      header: (host) => `🌐 *Web Audit Report: \`${host}\`*`,
      availability: '⚡ *Availability:*',
      online: (code, text) => `ONLINE (${code} ${text})`,
      offline: 'OFFLINE / UNREACHABLE',
      latency: '📶 *Latency:*',
      serverHeader: '🖥 *Server Header:*',
      scoreLabel: (total, grade) => `🏆 *Health Score:* \`${total}/100\` (Grade *${grade}*)`,
      redirectedTo: (url) => `\n↪️ *Redirected to:* \`${url}\``,
      uptimeWatchActive: '\n🔔 *Uptime Watch:* Active (monitoring every 5m)',
      securityHeader: '🛡 *Security Headers:*',
      sslHeader: '🔒 *SSL / TLS Certificate:*',
      sslStatusValid: '  • *Status:* ✅ Valid & Secure',
      sslStatusInvalid: '  • *Status:* ❌ Issues Detected',
      sslIssuer: (issuer) => `  • *Issuer:* ${issuer}`,
      sslExpires: (date, days) => `  • *Expires:* ${date} (${days} days remaining)`,
      sslDetails: (err) => `  • *Details:* ${err}`,
      metaHeader: '📄 *Page Metadata:*',
      metaTitle: (titleText) => `  • *Title:* ${titleText}`,
      metaDesc: (descText) => `  • *Description:* ${descText}`,
      metaRobotsNoindex: '  • *Robots:* ⚠️ `noindex` detected',
      noneDetected: '_None detected_',
      auditedAt: (date) => `🕒 *Audited at:* \`${date}\``,
    },

    sslCmd: {
      usage: '🔒 *SSL Check Usage:*\nSend `/ssl example.com` to inspect a domain\'s TLS certificate.',
      checking: (host) => `🔒 *Inspecting SSL/TLS certificate for:* \`${host}\`...`,
      reportTitle: (host) => `🔒 *SSL/TLS Report: \`${host}\`*`,
      validFrom: (date) => `  • *Valid From:* ${date}`,
    },

    historyCmd: {
      empty: (host) =>
        host
          ? `📭 No audit history found for \`${host}\` yet.`
          : '📭 You have not run any audits yet. Send a domain like `github.com` to get started!',
      header: (host) =>
        host ? `📈 *Audit History: \`${host}\`*\n\n` : '📈 *Your Recent Audit History*\n\n',
      summary: (count, avg, min, max) =>
        `📊 *Summary (${count} checks):* Avg \`${avg}ms\` | Min \`${min}ms\` | Max \`${max}ms\`\n\n`,
    },

    statsCmd: {
      text: (d) =>
        `📊 *Bot & Usage Statistics*\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `👤 *Your Stats:*\n` +
        `  • Audits run: \`${d.userAudits}\`\n` +
        `  • Monitored sites: \`${d.userMonitors} / ${d.maxMonitors}\`\n\n` +
        `🌐 *Global Telemetry:*\n` +
        `  • Total audits: \`${d.totalAudits}\`\n` +
        `  • Active monitors: \`${d.activeMonitors}\`\n` +
        `  • Paused monitors: \`${d.pausedMonitors}\`\n` +
        `  • Unique domains: \`${d.uniqueHosts}\`\n` +
        `  • Avg latency: \`${d.avgLatencyMs}ms\`\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `💼 _Built by Reza | Web Audit & Uptime Bot_`,
    },

    buttons: {
      recheck: '🔄 Recheck',
      monitored: '✅ Monitored',
      monitorUptime: '🔔 Monitor Uptime',
      remove: (host) => `❌ ${host}`,
      pause: () => '⏸ Pause',
      resume: () => '▶️ Resume',
      auditNow: () => '🔍 Audit',
      refreshList: '🔄 Refresh Status',
    },

    callbacks: {
      rechecking: (host) => `🔄 Re-auditing ${host}...`,
      limitReached: (max) =>
        `⚠️ Limit reached! You can monitor up to ${max} websites. Use /list to remove some.`,
      alreadyMonitored: (host) => `ℹ️ "${host}" is already in your monitor list!`,
      monitorAdded: (host) => `🔔 Successfully added "${host}" to 24/7 uptime monitoring!`,
      monitoredInfo: (host) =>
        `🔔 ${host} is currently being checked every 5 mins. Use /list to manage.`,
      monitorRemoved: '✅ Website removed from monitoring.',
      monitorPaused: (host) => `⏸ Monitoring paused for ${host}.`,
      monitorResumed: (host) => `▶️ Monitoring resumed for ${host}.`,
      monitorNotFound: 'Monitor not found or already deleted.',
      listRefreshed: '🔄 List refreshed',
      genericError: 'An error occurred while processing.',
    },

    list: {
      empty: (max) =>
        `📋 *Your Monitored Websites (0 / ${max})*\n\n` +
        `You have no websites actively monitored right now.\n\n` +
        `💡 *How to add one:*\n` +
        `1. Send any domain or URL to audit it.\n` +
        `2. Click the *"🔔 Monitor Uptime"* button underneath the report!`,
      header: (count, max) =>
        `📋 *Your Monitored Websites (${count} / ${max})*\n` +
        `_Health checks & SSL expiry alerts run automatically every 5 minutes._\n\n`,
      statusUp: '🟢 UP',
      statusDown: '🔴 DOWN',
      statusPaused: '⏸ PAUSED',
      pendingCheck: 'Pending check',
      itemStatus: (icon) => `   • Status: ${icon}`,
      itemLatency: (ms) => `   • Last latency: \`${ms}ms\``,
      itemLastCheck: (time) => `   • Last check: \`${time}\``,
    },

    alerts: {
      down: (hostname, error, timeString) =>
        `🚨 <b>UPTIME ALERT: Website DOWN</b>\n\n` +
        `🌐 <b>Host:</b> <code>${hostname}</code>\n` +
        `⚠️ <b>Reason:</b> ${error || 'No response / server error'}\n` +
        `⏱ <b>Checked:</b> ${timeString}\n\n` +
        `<i>Our monitoring engine will notify you the moment it recovers.</i>`,
      up: (hostname, statusCode, latencyMs, timeString) =>
        `✅ <b>RECOVERY ALERT: Website Back ONLINE</b>\n\n` +
        `🌐 <b>Host:</b> <code>${hostname}</code>\n` +
        `⚡ <b>HTTP Status:</b> ${statusCode || 200}\n` +
        `📶 <b>Response Latency:</b> ${latencyMs}ms\n` +
        `⏱ <b>Recovered:</b> ${timeString}`,
      sslExpiring: (hostname, daysRemaining, expiryDate) =>
        `⚠️ <b>SSL EXPIRY WARNING</b>\n\n` +
        `🌐 <b>Host:</b> <code>${hostname}</code>\n` +
        `🔒 <b>Days remaining:</b> ${daysRemaining} day(s)\n` +
        `📅 <b>Expires on:</b> ${expiryDate}\n\n` +
        `<i>Please renew your TLS certificate soon to avoid downtime.</i>`,
    },
  },

  fa: {
    footer: '💼 _ساخته شده توسط رضا | ربات بررسی وب‌سایت و پایش آپتایم_',
    rateLimit: '⚠️ *محدودیت تعداد درخواست!* لطفاً چند ثانیه صبر کنید و دوباره تلاش کنید.',
    rateLimitAlert: '⚠️ محدودیت درخواست! لطفاً چند ثانیه صبر کنید.',
    chooseLanguageTitle:
      '🌐 *لطفاً زبان مورد نظر خود را انتخاب کنید:*\nChoose your preferred language:',
    languageUpdated: '✅ زبان ربات به *فارسی* 🇮🇷 تغییر یافت.',
    languageUpdatedAlert: '✅ زبان به فارسی تغییر کرد!',
    btnEnglish: '🇺🇸 English',
    btnPersian: '🇮🇷 فارسی',
    btnChangeLanguage: '🌐 تغییر زبان (English / فارسی)',

    startWelcome: (name, isPortfolio) => {
      let msg = `👋 *سلام ${name}!* به ربات *بررسی وب‌سایت و پایش آپتایم* خوش آمدید.\n\n`;
      if (isPortfolio) {
        msg +=
          `🌟 *خوش آمدید!* خوشحالم که از طریق پورتفولیو به اینجا سر زدید.\n` +
          `این ربات یک نمونه زنده از معماری میکروسرویس و پایدار در Node.js است.\n\n`;
      }
      msg +=
        `⚡ *امکانات ربات:*\n` +
        `• *آنالیز آنی وب‌سایت:* هر دامنه یا لینکی بفرستید تا وضعیت HTTP، هدرهای سرور، پینگ/تاخیر، تگ‌های سئو و متادیتای OpenGraph بررسی شود.\n` +
        `• *بررسی گواهی SSL / TLS:* نمایش صادرکننده، وضعیت اعتبار و روزهای باقی‌مانده تا انقضای گواهی.\n` +
        `• *پایش ۲۴/۷ آپتایم:* مانیتورینگ خودکار تا ۵ سایت به صورت شبانه‌روزی و ارسال هشدار فوری در تلگرام هنگام قطعی یا وصل مجدد.\n` +
        `• *API آمار زنده:* ارائه آمار لحظه‌ای به داشبورد پورتفولیو از طریق \`GET /api/stats\`.\n\n` +
        `🚀 *شروع کار:*\n` +
        `کافیست آدرس یک سایت یا دامنه را ارسال کنید، مثلاً:\n` +
        `👉 \`github.com\` یا \`https://stripe.com\`\n\n` +
        `📋 *دستورات:*\n` +
        `• /list - مشاهده، توقف موقت یا حذف سایت‌های تحت پایش\n` +
        `• /ssl \`domain\` - بررسی سریع گواهی SSL/TLS\n` +
        `• /history \`[domain]\` - تاریخچه بررسی‌ها و آمار تاخیر\n` +
        `• /stats - آمار استفاده شما و آمار کل ربات\n` +
        `• /lang - تغییر زبان (فارسی / English)\n` +
        `• /help - راهنمای کامل استفاده\n\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `💼 _ساخته شده توسط رضا | ربات بررسی وب‌سایت و پایش آپتایم_`;
      return msg;
    },

    helpText: (maxMonitors) =>
      `📖 *راهنمای ربات بررسی وب‌سایت و پایش آپتایم*\n\n` +
      `1️⃣ *بررسی و آنالیز وب‌سایت:*\n` +
      `کافیست آدرس یا دامنه سایت مورد نظر را بفرستید (مثلاً \`google.com\` یا \`https://vercel.com\`). ربات بلافاصله سرعت پاسخگویی، گواهی SSL و اطلاعات سئو را استخراج می‌کند.\n\n` +
      `2️⃣ *پایش خودکار آپتایم:*\n` +
      `پس از دریافت گزارش، روی دکمه *"🔔 پایش آپتایم"* کلیک کنید. ربات هر ۵ دقیقه سایت شما را چک می‌کند و در صورت قطعی یا بازگشت به حالت آنلاین، فوراً به شما اطلاع می‌دهد.\n\n` +
      `3️⃣ *مدیریت لیست پایش:*\n` +
      `با دستور /list می‌توانید وضعیت سایت‌های تحت پایش را ببینید و هر کدام را خواستید حذف کنید (حداکثر ${maxMonitors} سایت برای هر کاربر).\n\n` +
      `4️⃣ *تغییر زبان:*\n` +
      `با دستور /lang در هر زمان می‌توانید زبان ربات را بین فارسی و انگلیسی تغییر دهید.\n\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `💼 _ساخته شده توسط رضا | ربات بررسی وب‌سایت و پایش آپتایم_`,

    invalidUrl:
      `❌ *آدرس یا دامنه نامعتبر است*\n\n` +
      `لطفاً یک دامنه یا لینک معتبر ارسال کنید، مثلاً:\n` +
      `• \`example.com\`\n` +
      `• \`https://portfolio.dev\`\n` +
      `• \`sub.domain.org/path\``,

    auditingWait: (host) =>
      `⏳ *در حال بررسی وب‌سایت:* \`${host}\`...\n_در حال اندازه‌گیری تاخیر، بررسی گواهی SSL و استخراج متادیتا..._`,

    auditFailed: (host, errMsg) =>
      `❌ *بررسی با خطا مواجه شد*\n\nامکان بررسی \`${host}\` وجود نداشت.\nخطا: ${errMsg}`,

    report: {
      header: (host) => `🌐 *گزارش بررسی وب‌سایت: \`${host}\`*`,
      availability: '⚡ *وضعیت دسترسی:*',
      online: (code, text) => `آنلاین (${code} ${text})`,
      offline: 'آفلاین / غیرقابل دسترس',
      latency: '📶 *تاخیر (Latency):*',
      serverHeader: '🖥 *هدر سرور:*',
      scoreLabel: (total, grade) => `🏆 *امتیاز سلامت:* \`${total}/100\` (رتبه *${grade}*)`,
      redirectedTo: (url) => `\n↪️ *ریدایرکت به:* \`${url}\``,
      uptimeWatchActive: '\n🔔 *پایش آپتایم:* فعال (بررسی هر ۵ دقیقه)',
      securityHeader: '🛡 *هدرهای امنیتی:*',
      sslHeader: '🔒 *گواهی SSL / TLS:*',
      sslStatusValid: '  • *وضعیت:* ✅ معتبر و امن',
      sslStatusInvalid: '  • *وضعیت:* ❌ دارای مشکل',
      sslIssuer: (issuer) => `  • *صادرکننده:* ${issuer}`,
      sslExpires: (date, days) => `  • *انقضا:* ${date} (${days} روز باقی‌مانده)`,
      sslDetails: (err) => `  • *جزئیات:* ${err}`,
      metaHeader: '📄 *متادیتای صفحه (SEO):*',
      metaTitle: (titleText) => `  • *عنوان (Title):* ${titleText}`,
      metaDesc: (descText) => `  • *توضیحات:* ${descText}`,
      metaRobotsNoindex: '  • *Robots:* ⚠️ تگ `noindex` شناسایی شد',
      noneDetected: '_یافت نشد_',
      auditedAt: (date) => `🕒 *زمان بررسی:* \`${date}\``,
    },

    sslCmd: {
      usage: '🔒 *راهنمای دستور SSL:*\nبرای بررسی گواهی TLS یک دامنه بفرستید: `/ssl example.com`',
      checking: (host) => `🔒 *در حال بررسی گواهی SSL/TLS برای:* \`${host}\`...`,
      reportTitle: (host) => `🔒 *گزارش گواهی SSL/TLS: \`${host}\`*`,
      validFrom: (date) => `  • *شروع اعتبار:* ${date}`,
    },

    historyCmd: {
      empty: (host) =>
        host
          ? `📭 هنوز تاریخچه بررسی برای \`${host}\` ثبت نشده است.`
          : '📭 هنوز هیچ بررسی انجام نداده‌اید. برای شروع یک دامنه مثل `github.com` ارسال کنید!',
      header: (host) =>
        host ? `📈 *تاریخچه بررسی: \`${host}\`*\n\n` : '📈 *تاریخچه اخیر بررسی‌های شما*\n\n',
      summary: (count, avg, min, max) =>
        `📊 *خلاصه (${count} بررسی):* میانگین \`${avg}ms\` | کمترین \`${min}ms\` | بیشترین \`${max}ms\`\n\n`,
    },

    statsCmd: {
      text: (d) =>
        `📊 *آمار ربات و فعالیت شما*\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `👤 *آمار شما:*\n` +
        `  • تعداد بررسی‌ها: \`${d.userAudits}\`\n` +
        `  • سایت‌های تحت پایش: \`${d.userMonitors} / ${d.maxMonitors}\`\n\n` +
        `🌐 *آمار کل سیستم:*\n` +
        `  • کل بررسی‌ها: \`${d.totalAudits}\`\n` +
        `  • پایش‌های فعال: \`${d.activeMonitors}\`\n` +
        `  • پایش‌های متوقف‌شده: \`${d.pausedMonitors}\`\n` +
        `  • دامنه‌های یکتا: \`${d.uniqueHosts}\`\n` +
        `  • میانگین تاخیر: \`${d.avgLatencyMs}ms\`\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `💼 _ساخته شده توسط رضا | ربات بررسی وب‌سایت و پایش آپتایم_`,
    },

    buttons: {
      recheck: '🔄 بررسی مجدد',
      monitored: '✅ در حال پایش',
      monitorUptime: '🔔 پایش آپتایم',
      remove: (host) => `❌ ${host}`,
      pause: () => '⏸ توقف',
      resume: () => '▶️ ادامه',
      auditNow: () => '🔍 آنالیز',
      refreshList: '🔄 بروزرسانی وضعیت',
    },

    callbacks: {
      rechecking: (host) => `🔄 در حال بررسی مجدد ${host}...`,
      limitReached: (max) =>
        `⚠️ سقف مجاز پر شده است! حداکثر ${max} سایت می‌توانید پایش کنید. از /list برای حذف استفاده کنید.`,
      alreadyMonitored: (host) => `ℹ️ دامنه "${host}" هم‌اکنون در لیست پایش شما وجود دارد!`,
      monitorAdded: (host) => `🔔 دامنه "${host}" با موفقیت به پایش ۲۴/۷ اضافه شد!`,
      monitoredInfo: (host) =>
        `🔔 دامنه ${host} هر ۵ دقیقه بررسی می‌شود. برای مدیریت از /list استفاده کنید.`,
      monitorRemoved: '✅ وب‌سایت از لیست پایش حذف شد.',
      monitorPaused: (host) => `⏸ پایش دامنه ${host} موقتاً متوقف شد.`,
      monitorResumed: (host) => `▶️ پایش دامنه ${host} از سر گرفته شد.`,
      monitorNotFound: 'مورد نظر یافت نشد یا قبلاً حذف شده است.',
      listRefreshed: '🔄 لیست بروزرسانی شد',
      genericError: 'خطایی در پردازش درخواست رخ داد.',
    },

    list: {
      empty: (max) =>
        `📋 *وب‌سایت‌های تحت پایش شما (0 / ${max})*\n\n` +
        `در حال حاضر هیچ وب‌سایتی را پایش نمی‌کنید.\n\n` +
        `💡 *نحوه افزودن:*\n` +
        `۱. آدرس یا دامنه سایت را برای آنالیز بفرستید.\n` +
        `۲. زیر گزارش، دکمه *"🔔 پایش آپتایم"* را بزنید!`,
      header: (count, max) =>
        `📋 *وب‌سایت‌های تحت پایش شما (${count} / ${max})*\n` +
        `_بررسی سلامت و هشدار انقضای SSL هر ۵ دقیقه انجام می‌شود._\n\n`,
      statusUp: '🟢 آنلاین (UP)',
      statusDown: '🔴 آفلاین (DOWN)',
      statusPaused: '⏸ متوقف (PAUSED)',
      pendingCheck: 'در انتظار اولین بررسی',
      itemStatus: (icon) => `   • وضعیت: ${icon}`,
      itemLatency: (ms) => `   • آخرین تاخیر: \`${ms}ms\``,
      itemLastCheck: (time) => `   • آخرین بررسی: \`${time}\``,
    },

    alerts: {
      down: (hostname, error, timeString) =>
        `🚨 <b>هشدار آپتایم: وب‌سایت از دسترس خارج شد</b>\n\n` +
        `🌐 <b>دامنه:</b> <code>${hostname}</code>\n` +
        `⚠️ <b>علت:</b> ${error || 'عدم پاسخگویی یا خطای سرور'}\n` +
        `⏱ <b>زمان بررسی:</b> ${timeString}\n\n` +
        `<i>سیستم به محض آنلاین شدن مجدد سایت به شما اطلاع خواهد داد.</i>`,
      up: (hostname, statusCode, latencyMs, timeString) =>
        `✅ <b>هشدار بازیابی: وب‌سایت دوباره آنلاین شد</b>\n\n` +
        `🌐 <b>دامنه:</b> <code>${hostname}</code>\n` +
        `⚡ <b>کد وضعیت HTTP:</b> ${statusCode || 200}\n` +
        `📶 <b>تاخیر پاسخگویی:</b> ${latencyMs}ms\n` +
        `⏱ <b>زمان بازیابی:</b> ${timeString}`,
      sslExpiring: (hostname, daysRemaining, expiryDate) =>
        `⚠️ <b>هشدار انقضای گواهی SSL</b>\n\n` +
        `🌐 <b>دامنه:</b> <code>${hostname}</code>\n` +
        `🔒 <b>روزهای باقی‌مانده:</b> ${daysRemaining} روز\n` +
        `📅 <b>تاریخ انقضا:</b> ${expiryDate}\n\n` +
        `<i>لطفاً هرچه زودتر گواهی TLS خود را تمدید کنید.</i>`,
    },
  },
};

/**
 * Returns the translation object for the given language ('en' or 'fa').
 */
export function t(lang: Language = 'en'): TranslationSchema {
  return lang === 'fa' ? messages.fa : messages.en;
}
