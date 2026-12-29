# 🌐 ربات بررسی وب‌سایت و پایش آپتایم (Web Audit & Uptime Monitor Bot)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x_Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B_LTS-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Telegram](https://img.shields.io/badge/Telegram_Bot-grammY-26A5E4?logo=telegram&logoColor=white)](https://grammy.dev/)
[![Database](https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white)](https://github.com/WiseLibs/better-sqlite3)
[![HTML Parser](https://img.shields.io/badge/Parser-cheerio-E83E8C)](https://cheerio.js.org/)
[![Docker](https://img.shields.io/badge/Deployment-Docker_%26_Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> یک ربات تلگرام حرفه‌ای و آماده اجرا، ساخته‌شده با **TypeScript (Strict Mode)** و Node.js مدرن (ESM) که به‌صورت لحظه‌ای عملکرد، امنیت و سئوی وب‌سایت‌ها را بررسی می‌کند، گواهی‌های SSL/TLS را تحلیل می‌نماید، امتیاز سلامت (Health Score) می‌دهد و به‌صورت ۲۴/۷ آپتایم سایت‌ها را همراه با هشدار قطعی و هشدار انقضای SSL پایش می‌کند؛ به‌علاوه یک REST API سبک برای نمایش آمار زنده در سایت پورتفولیو.

---

## 📑 فهرست مطالب

- [معماری پروژه](#-معماری-پروژه)
- [ویژگی‌های کلیدی](#-ویژگیهای-کلیدی)
- [دستورات ربات](#-دستورات-ربات)
- [تکنولوژی‌های استفاده‌شده](#-تکنولوژیهای-استفادهشده)
- [ساختار پوشه‌ها و فایل‌ها](#-ساختار-پوشهها-و-فایلها)
- [راهنمای راه‌اندازی سریع](#-راهنمای-راهاندازی-سریع)
- [استقرار با Docker](#-استقرار-با-docker)
- [تنظیمات محیطی (.env)](#-تنظیمات-محیطی-env)
- [API آمار زنده برای پورتفولیو](#-api-آمار-زنده-برای-پورتفولیو)
- [پایداری و آمادگی برای محیط عملیاتی](#-پایداری-و-آمادگی-برای-محیط-عملیاتی)
- [سازنده و لایسنس](#-سازنده-و-لایسنس)

---

## 🏛 معماری پروژه

برنامه به‌صورت کاملاً ماژولار و در **TypeScript Strict Mode** طراحی شده و هر بخش مسئولیت مشخصی دارد:

```mermaid
flowchart TD
    User([کاربر تلگرام]) <--> BotEngine["موتور ربات grammY\n+ Rate Limiter + Command Menu"]

    subgraph CoreServices ["سرویس‌های اصلی برنامه (TypeScript)"]
        Auditor["آنالایزر وب‌سایت\n(Score, Security Headers, SEO, Redirects)"]
        SSLChecker["بررسی‌کننده نیتیو SSL/TLS\n(node:tls + SNI)"]
        CronMonitor["سرویس پایش خودکار\n(UP/DOWN + SSL Expiry Alerts)"]
        StatsAPI["API سبک آمار زنده\n(GET /api/stats & /api/health)"]
    end

    subgraph DataStore ["لایه ذخیره‌سازی"]
        DB[(SQLite - WAL Mode\nmonitors, audit_logs, user_settings)]
    end

    PortfolioUI([فرانت‌اند پورتفولیو]) <--"GET /api/stats (CORS: *)"-- StatsAPI
    BotEngine --> Auditor
    BotEngine --> SSLChecker
    Auditor --> SSLChecker
    Auditor --> DB
    BotEngine <--> DB
    CronMonitor <--> DB
    CronMonitor --> SSLChecker
    CronMonitor --"هشدار قطعی / بازیابی / انقضای SSL"--> BotEngine
    StatsAPI <--> DB
```

---

## ✨ ویژگی‌های کلیدی

1. **آنالیز آنی وب‌سایت + امتیاز سلامت (0–100 / A–F):**
   - اندازه‌گیری دقیق تاخیر پاسخگویی شبکه با `performance.now()`.
   - بررسی کد وضعیت HTTP، ریدایرکت‌ها (`Redirected to`) و هدر سرور (`Server`).
   - بررسی ۵ هدر امنیتی کلیدی: `HSTS`، `CSP`، `X-Frame-Options`، `X-Content-Type-Options` و `Referrer-Policy`.
   - استخراج `<title>`، `<meta name="description">`، `og:image`، `canonical` و هشدار تگ `noindex` در `robots`.
   - محاسبه امتیاز سلامت (۰ تا ۱۰۰) همراه با رتبه حرفه‌ای (`A` تا `F`).
2. **تحلیل عمیق گواهی SSL / TLS + هشدار انقضا:**
   - اتصال مستقیم با ماژول نیتیو `node:tls` روی پورت ۴۴۳ همراه با پشتیبانی از SNI.
   - دستور اختصاصی `/ssl <domain>` برای بررسی سریع صادرکننده، تاریخ شروع، انقضا و روزهای باقی‌مانده.
   - ارسال خودکار **هشدار انقضای گواهی SSL** در آستانه‌های ۱۴، ۷ و ۳ روز باقی‌مانده (بدون اسپم، و ریست خودکار پس از تمدید گواهی).
3. **پایش خودکار ۲۴/۷ آپتایم با قابلیت توقف موقت:**
   - اجرای کرون‌جاب با `node-cron` هر ۵ دقیقه یک‌بار فقط برای دامنه‌های فعال (غير متوقف).
   - ارسال درخواست `HEAD` به همراه Fallback خودکار به `GET` در صورت محدودیت سرور مقصد.
   - ثبت آخرین تاخیر (`last_latency_ms`) و امکان **Pause / Resume** و **آنالیز فوری** از داخل `/list`.
4. **تاریخچه بررسی‌ها و آمار زنده:**
   - دستور `/history [domain]` برای مشاهده آخرین بررسی‌ها همراه با میانگین، کمترین و بیشترین تاخیر (Latency).
   - دستور `/stats` برای نمایش آمار شخصی شما و آمار کل ربات.
5. **پشتیبانی کامل دوزبانه (فارسی و انگلیسی):**
   - تغییر زبان در هر لحظه با `/lang` یا دکمه زیر پیام `/start`.
   - ذخیره زبان انتخابی هر کاربر در دیتابیس برای گزارش‌ها، دکمه‌ها و هشدارها.
6. **REST API آمار زنده برای پورتفولیو:**
   - سرور سبک با ماژول داخلی `node:http` و CORS باز (`*`).
   - پشتیبانی از مسیرهای `GET /api/stats`، `GET /health` و `GET /api/health`.
7. **امنیت و پایداری:**
   - فرار‌سازی ایمن HTML (`escapeHtml`) در هشدارها و Markdown (`escapeMarkdown`) در گزارش‌ها.
   - محدودکننده نرخ درخواست (`@grammyjs/ratelimiter`) با سقف ۵ درخواست در ۱۰ ثانیه.
   - موتور دوگانه SQLite (`node:sqlite` در Node 22.5+ / 24+ و `better-sqlite3` در Node 20) با حالت `WAL` و مایگریشن خودکار ستون‌ها.
   - ثبت خودکار منوی دستورات تلگرام با `setMyCommands` هنگام اجرا.

---

## 🤖 دستورات ربات

| دستور | توضیح |
| :--- | :--- |
| `/start` | شروع کار با ربات و نمایش راهنما (پشتیبانی از دیپ‌لینک `?start=portfolio`) |
| `/list` | مدیریت سایت‌های تحت پایش (آنالیز فوری، توقف/ادامه موقت، حذف، بروزرسانی) |
| `/ssl <domain>` | بررسی سریع گواهی SSL/TLS یک دامنه |
| `/history [domain]` | مشاهده تاریخچه اخیر بررسی‌ها و آمار تاخیر (میانگین / حداقل / حداکثر) |
| `/stats` | مشاهده آمار استفاده شما و آمار کل ربات |
| `/lang` | تغییر زبان بین **English** و **فارسی** |
| `/help` | راهنمای کامل استفاده از ربات |
| *ارسال مستقیم لینک یا دامنه* | اجرای آنالیز کامل وب‌سایت (مثلاً `github.com` یا `https://example.com`) |

---

## 🛠 تکنولوژی‌های استفاده‌شده

| بخش | تکنولوژی | توضیح |
| :--- | :--- | :--- |
| **زبان** | TypeScript 5.x (`strict: true`) | تایپ‌سیفتی کامل، خروجی ESM در `dist/` |
| **محیط اجرا** | Node.js 20+ (ESM) | ماژول‌های استاندارد ES، `fetch` و `tls` داخلی |
| **فریم‌ورک ربات** | [`grammY`](https://grammy.dev/) | فریم‌ورک مدرن و سریع برای ساخت ربات تلگرام |
| **محدودکننده اسپم** | [`@grammyjs/ratelimiter`](https://grammy.dev/plugins/ratelimiter) | کنترل نرخ درخواست کاربران |
| **تحلیلگر HTML** | [`cheerio`](https://cheerio.js.org/) | استخراج سریع متادیتا و تگ‌های سئو |
| **دیتابیس** | `node:sqlite` / `better-sqlite3` | ذخیره‌سازی سریع SQLite با حالت WAL و مایگریشن امن |
| **زمان‌بند** | [`node-cron`](https://github.com/kelektiv/node-cron) | اجرای خودکار پایش آپتایم هر ۵ دقیقه |
| **سرور API** | ماژول داخلی `node:http` | سرویس‌دهی سبک بدون وابستگی اضافه |
| **کانتینرسازی** | Docker (Multi-stage) & Compose | بیلد دو‌مرحله‌ای TypeScript با ایمیج `node:20-alpine` |

---

## 📁 ساختار پوشه‌ها و فایل‌ها

```text
telegram-bot/
├── .env.example              # نمونه فایل تنظیمات محیطی
├── .gitignore                # نادیده‌گرفتن node_modules، dist، data و .env
├── .dockerignore             # فایل‌های نادیده‌گرفته‌شده هنگام بیلد داکر
├── Dockerfile                # بیلد چندمرحله‌ای TypeScript برای محیط عملیاتی
├── docker-compose.yml        # تنظیمات Docker Compose با Volume و Healthcheck
├── tsconfig.json             # تنظیمات کامپایلر TypeScript (Strict Mode)
├── package.json              # اسکریپت‌ها و وابستگی‌ها
├── README.md                 # مستندات پروژه
├── src/
│   ├── index.ts              # نقطه ورود، ثبت منوی دستورات و Graceful Shutdown
│   ├── config/
│   │   └── env.ts            # بارگذاری و اعتبارسنجی متغیرهای .env
│   ├── db/
│   │   └── database.ts       # اتصال SQLite، مایگریشن خودکار، تاریخچه و آمار
│   ├── i18n/
│   │   └── messages.ts       # دیکشنری کامل فارسی و انگلیسی
│   ├── services/
│   │   ├── sslChecker.ts     # بررسی گواهی SSL روی پورت 443
│   │   ├── auditor.ts        # آنالیز سایت، هدرهای امنیتی، سئو و امتیاز سلامت
│   │   └── monitor.ts        # کرون‌جاب آپتایم، هشدار انقضای SSL و escapeHtml
│   ├── bot/
│   │   └── bot.ts            # دستورات، گزارش‌ساز و دکمه‌های شیشه‌ای grammY
│   └── api/
│       └── statsServer.ts    # سرور HTTP با CORS برای /api/stats و /api/health
└── test/
    ├── auditor.test.ts       # تست‌های نرمال‌سازی URL و امتیاز سلامت
    ├── bot.test.ts           # تست‌های گزارش، دکمه‌ها، فارسی و escapeHtml
    ├── database.test.ts      # تست‌های SQLite، pause/resume، تاریخچه و آمار
    └── statsServer.test.ts   # تست‌های API آمار، Health و CORS
```

---

## 🚀 راهنمای راه‌اندازی سریع

### پیش‌نیازها
- نصب بودن [Node.js 20+](https://nodejs.org/)
- دریافت توکن ربات تلگرام از [@BotFather](https://t.me/BotFather)

### نصب و اجرا به‌صورت لوکال

۱. **نصب وابستگی‌ها:**
   ```bash
   npm install
   ```

۲. **تنظیم فایل `.env`:**
   ```bash
   cp .env.example .env
   ```
   سپس توکن ربات خود را در `.env` قرار دهید:
   ```env
   BOT_TOKEN=123456789:AAYourTelegramBotTokenHere
   PORT=3000
   ```

۳. **بررسی تایپ‌ها، بیلد و اجرا:**
   ```bash
   # بررسی خطاهای TypeScript
   npm run typecheck

   # کامپایل TypeScript به پوشه dist/
   npm run build

   # اجرای نسخه کامپایل‌شده
   npm start

   # اجرای حالت توسعه با tsx و ریستارت خودکار
   npm run dev
   ```

۴. **اجرای تست‌ها:**
   ```bash
   npm test
   ```

---

## 🐳 استقرار با Docker

```bash
# اطمینان از تنظیم BOT_TOKEN در فایل .env
docker compose up -d --build

# مشاهده لاگ‌ها
docker compose logs -f

# متوقف کردن سرویس
docker compose down
```

---

## ⚙️ تنظیمات محیطی (`.env`)

| متغیر | نوع | مقدار پیش‌فرض | توضیح |
| :--- | :--- | :--- | :--- |
| `BOT_TOKEN` | `string` | *(الزامی)* | توکن ربات تلگرام دریافتی از `@BotFather` |
| `PORT` | `number` | `3000` | پورت سرور Stats API |
| `DATABASE_PATH` | `string` | `./data/bot.db` | مسیر فایل دیتابیس SQLite |
| `CRON_SCHEDULE` | `string` | `*/5 * * * *` | زمان‌بندی کرون برای بررسی آپتایم |
| `MAX_MONITORS_PER_USER` | `number` | `5` | حداکثر تعداد سایت‌های قابل پایش برای هر کاربر |
| `REQUEST_TIMEOUT_MS` | `number` | `10000` | مهلت زمانی درخواست HTTP (میلی‌ثانیه) |
| `SSL_TIMEOUT_MS` | `number` | `5000` | مهلت زمانی اتصال TLS/SSL (میلی‌ثانیه) |
| `USER_AGENT` | `string` | `WebAuditBot/1.0` | هدر User-Agent ارسالی هنگام بررسی سایت‌ها |

---

## 📊 API آمار زنده برای پورتفولیو

مسیر `GET /api/stats` روی پورت `3000` با CORS باز (`*`) خروجی JSON زیر را برمی‌گرداند:

```json
{
  "status": "online",
  "totalAudits": 142,
  "activeMonitors": 34,
  "pausedMonitors": 4,
  "uniqueWebsitesMonitored": 27,
  "avgLatencyMs": 185,
  "uptimeSeconds": 86420,
  "timestamp": "2026-12-29T00:00:00.000Z"
}
```

همچنین مسیرهای `GET /health` و `GET /api/health` برای مانیتورینگ سلامت سرویس در دسترس هستند.

---

## 🛡 پایداری و آمادگی برای محیط عملیاتی

- **کنترل اسپم**: محدودیت ۵ درخواست در ۱۰ ثانیه برای هر کاربر با `@grammyjs/ratelimiter`.
- **پایش سازگار با CDNها**: استفاده از `HEAD` و تغییر خودکار به `GET` در صورت خطای `405` یا `403`.
- **دیتابیس مقاوم**: فعال بودن حالت `WAL` در SQLite به همراه مایگریشن خودکار ستون‌های جدید روی دیتابیس‌های قبلی.
- **خاموشی ایمن (Graceful Shutdown)**: بستن صحیح ربات، کرون‌جاب، سرور HTTP و دیتابیس هنگام دریافت `SIGINT` و `SIGTERM`.

---

## 👤 سازنده و لایسنس

طراحی و پیاده‌سازی توسط **رضا (Reza)** — منتشرشده تحت لایسنس [MIT](LICENSE).
