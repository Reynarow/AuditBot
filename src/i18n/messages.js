/**
 * Bilingual (English & Persian/Farsi) localization dictionary.
 * @typedef {'en'|'fa'} Language
 */

export const messages = {
  en: {
    footer: '💼 _Built by Reza | Web Audit & Uptime Bot_',
    rateLimit: '⚠️ *Rate limit exceeded.* Please slow down and try again in a few seconds.',
    rateLimitAlert: '⚠️ Rate limit reached. Please wait a few seconds.',
    chooseLanguageTitle: '🌐 *Choose your preferred language:*\nلطفاً زبان مورد نظر خود را انتخاب کنید:',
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
        `• /list - View and manage your monitored websites\n` +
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
      uptimeWatchActive: '\n🔔 *Uptime Watch:* Active (monitoring every 5m)',
      sslHeader: '🔒 *SSL / TLS Certificate:*',
      sslStatusValid: '  • *Status:* ✅ Valid & Secure',
      sslStatusInvalid: '  • *Status:* ❌ Issues Detected',
      sslIssuer: (issuer) => `  • *Issuer:* ${issuer}`,
      sslExpires: (date, days) => `  • *Expires:* ${date} (${days} days remaining)`,
      sslDetails: (err) => `  • *Details:* ${err}`,
      metaHeader: '📄 *Page Metadata:*',
      metaTitle: (t) => `  • *Title:* ${t}`,
      metaDesc: (d) => `  • *Description:* ${d}`,
      noneDetected: '_None detected_',
      auditedAt: (date) => `🕒 *Audited at:* \`${date}\``,
    },

    buttons: {
      recheck: '🔄 Recheck',
      monitored: '✅ Monitored',
      monitorUptime: '🔔 Monitor Uptime',
      remove: (host) => `❌ Remove ${host}`,
      refreshList: '🔄 Refresh Status',
    },

    callbacks: {
      rechecking: (host) => `🔄 Re-auditing ${host}...`,
      limitReached: (max) => `⚠️ Limit reached! You can monitor up to ${max} websites. Use /list to remove some.`,
      alreadyMonitored: (host) => `ℹ️ "${host}" is already in your monitor list!`,
      monitorAdded: (host) => `🔔 Successfully added "${host}" to 24/7 uptime monitoring!`,
      monitoredInfo: (host) => `🔔 ${host} is currently being checked every 5 mins. Use /list to manage.`,
      monitorRemoved: '✅ Website removed from monitoring.',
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
        `_Health checks run automatically every 5 minutes._\n\n`,
      statusUp: '🟢 UP',
      statusDown: '🔴 DOWN',
      pendingCheck: 'Pending check',
      itemStatus: (icon) => `   • Status: ${icon}`,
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
    },
  },

  fa: {
    footer: '💼 _ساخته شده توسط رضا | ربات بررسی وب‌سایت و پایش آپتایم_',
    rateLimit: '⚠️ *محدودیت تعداد درخواست!* لطفاً چند ثانیه صبر کنید و دوباره تلاش کنید.',
    rateLimitAlert: '⚠️ محدودیت درخواست! لطفاً چند ثانیه صبر کنید.',
    chooseLanguageTitle: '🌐 *لطفاً زبان مورد نظر خود را انتخاب کنید:*\nChoose your preferred language:',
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
        `• /list - مشاهده و مدیریت سایت‌های تحت پایش\n` +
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
      uptimeWatchActive: '\n🔔 *پایش آپتایم:* فعال (بررسی هر ۵ دقیقه)',
      sslHeader: '🔒 *گواهی SSL / TLS:*',
      sslStatusValid: '  • *وضعیت:* ✅ معتبر و امن',
      sslStatusInvalid: '  • *وضعیت:* ❌ دارای مشکل',
      sslIssuer: (issuer) => `  • *صادرکننده:* ${issuer}`,
      sslExpires: (date, days) => `  • *انقضا:* ${date} (${days} روز باقی‌مانده)`,
      sslDetails: (err) => `  • *جزئیات:* ${err}`,
      metaHeader: '📄 *متادیتای صفحه (SEO):*',
      metaTitle: (t) => `  • *عنوان (Title):* ${t}`,
      metaDesc: (d) => `  • *توضیحات:* ${d}`,
      noneDetected: '_یافت نشد_',
      auditedAt: (date) => `🕒 *زمان بررسی:* \`${date}\``,
    },

    buttons: {
      recheck: '🔄 بررسی مجدد',
      monitored: '✅ در حال پایش',
      monitorUptime: '🔔 پایش آپتایم',
      remove: (host) => `❌ حذف ${host}`,
      refreshList: '🔄 بروزرسانی وضعیت',
    },

    callbacks: {
      rechecking: (host) => `🔄 در حال بررسی مجدد ${host}...`,
      limitReached: (max) => `⚠️ سقف مجاز پر شده است! حداکثر ${max} سایت می‌توانید پایش کنید. از /list برای حذف استفاده کنید.`,
      alreadyMonitored: (host) => `ℹ️ دامنه "${host}" هم‌اکنون در لیست پایش شما وجود دارد!`,
      monitorAdded: (host) => `🔔 دامنه "${host}" با موفقیت به پایش ۲۴/۷ اضافه شد!`,
      monitoredInfo: (host) => `🔔 دامنه ${host} هر ۵ دقیقه بررسی می‌شود. برای مدیریت از /list استفاده کنید.`,
      monitorRemoved: '✅ وب‌سایت از لیست پایش حذف شد.',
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
        `_بررسی سلامت سایت‌ها هر ۵ دقیقه به صورت خودکار انجام می‌شود._\n\n`,
      statusUp: '🟢 آنلاین (UP)',
      statusDown: '🔴 آفلاین (DOWN)',
      pendingCheck: 'در انتظار اولین بررسی',
      itemStatus: (icon) => `   • وضعیت: ${icon}`,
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
    },
  },
};

/**
 * Returns the translation object for the given language ('en' or 'fa').
 * @param {'en'|'fa'} [lang='en']
 */
export function t(lang = 'en') {
  return lang === 'fa' ? messages.fa : messages.en;
}
