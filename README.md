# 🌐 Web Audit & Uptime Monitor Bot

[![Node.js](https://img.shields.io/badge/Node.js-20%2B_LTS-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Telegram](https://img.shields.io/badge/Telegram_Bot-grammY-26A5E4?logo=telegram&logoColor=white)](https://grammy.dev/)
[![Database](https://img.shields.io/badge/Database-better--sqlite3-003B57?logo=sqlite&logoColor=white)](https://github.com/WiseLibs/better-sqlite3)
[![HTML Parser](https://img.shields.io/badge/Parser-cheerio-E83E8C)](https://cheerio.js.org/)
[![Docker](https://img.shields.io/badge/Deployment-Docker_%26_Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> A production-grade, modular Telegram Bot built in modern Node.js (ESM) that performs real-time website performance & SEO audits, deep SSL/TLS certificate inspections, and automated 24/7 uptime monitoring with instant alerts — complete with a lightweight live metrics REST API for developer portfolio integrations.

---

## 📑 Table of Contents

- [Architectural Overview](#-architectural-overview)
- [Key Features](#-key-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Quick Start Guide](#-quick-start-guide)
  - [Prerequisites](#prerequisites)
  - [Local Installation](#local-installation)
  - [Running Tests](#running-tests)
- [Docker Deployment](#-docker-deployment)
- [Configuration (.env)](#-configuration-env)
- [Bot Usage & Telegram Flow](#-bot-usage--telegram-flow)
- [Portfolio Live Stats API](#-portfolio-live-stats-api)
- [Resilience & Production Readiness](#-resilience--production-readiness)
- [Author & Credits](#-author--credits)

---

## 🏛 Architectural Overview

The application is structured into decoupled, single-responsibility services coordinated through a central lifecycle manager:

```mermaid
flowchart TD
    User([Telegram User]) <--> BotEngine["grammY Bot Engine\n+ Rate Limiter Middleware"]
    
    subgraph CoreServices ["Core Application Services"]
        Auditor["Website Auditor\n(cheerio, performance.now)"]
        SSLChecker["Native TLS SSL Checker\n(Node.js tls module)"]
        CronMonitor["Uptime Watchdog\n(node-cron: */5 * * * *)"]
        StatsAPI["Lightweight Stats REST API\n(GET /api/stats - Port 3000)"]
    end

    subgraph DataStore ["Persistence Layer"]
        DB[(better-sqlite3\nWAL Mode)]
    end

    PortfolioUI([Portfolio Frontend]) <--"GET /api/stats (CORS: *)"-- StatsAPI
    BotEngine --> Auditor
    Auditor --> SSLChecker
    Auditor --> DB
    BotEngine <--> DB
    CronMonitor <--> DB
    CronMonitor --"Outage / Recovery Alerts"--> BotEngine
    StatsAPI <--> DB
```

---

## ✨ Key Features

1. **Real-Time Website Auditing:**
   - Measures exact network round-trip latency (`performance.now()`).
   - Analyzes HTTP status codes, redirection hops, and server response headers (`Server`, `Cloudflare`, `nginx`).
   - Uses `cheerio` to parse HTML page `<title>`, `<meta name="description">`, and OpenGraph (`og:image`) tags.
2. **Deep SSL / TLS Certificate Analysis:**
   - Connects directly via Node's native `tls` module with SNI (`servername: hostname`).
   - Inspects certificate validity period, issuing Certificate Authority (CA), and exact remaining days before expiration.
   - Detects expired, self-signed, or untrusted certificates with detailed error reporting.
3. **Automated 24/7 Uptime Monitoring:**
   - Scheduled watchdog (`node-cron`) checks all subscribed domains every 5 minutes.
   - Smart HTTP probing (`HEAD` with fallback to `GET` for maximum CDN compatibility).
   - Instant push notifications when status transitions between `UP` and `DOWN` (with outage reason and recovery latency).
4. **Interactive Inline Keyboards:**
   - Instant `🔄 Recheck` button to trigger dynamic live audits without re-typing.
   - One-tap `🔔 Monitor Uptime` subscription button (enforcing a configurable per-user quota, default 5 sites).
   - `/list` command with inline `❌ Remove` buttons for effortless subscription management.
5. **Portfolio Metrics REST API:**
   - Built-in lightweight HTTP server serving `GET /api/stats` with full CORS (`Access-Control-Allow-Origin: *`).
   - Exposes live counters for total audits performed, active monitors, unique websites watched, and system uptime.
   - Easily embeddable into portfolio websites, dashboards, or status widgets.
6. **Enterprise Resilience & Security:**
   - Anti-spam sliding window rate limiter (`@grammyjs/ratelimiter`) preventing API exhaustion (5 requests per 10 seconds).
   - High-performance SQLite via `better-sqlite3` with Write-Ahead Logging (`WAL`) mode enabled.
   - Graceful shutdown handling (`SIGINT`, `SIGTERM`) stopping polling, closing HTTP listeners, and cleanly flushing SQLite journals.

---

## 🛠 Tech Stack

| Component | Technology | Description |
| :--- | :--- | :--- |
| **Runtime** | Node.js 20+ (ESM) | Native ES modules (`"type": "module"`), native `fetch`, native `tls` |
| **Telegram Framework** | [`grammY`](https://grammy.dev/) | Modern, type-safe Telegram Bot framework |
| **Rate Limiter** | [`@grammyjs/ratelimiter`](https://grammy.dev/plugins/ratelimiter) | Sliding-window anti-flood protection |
| **HTML Parser** | [`cheerio`](https://cheerio.js.org/) | Fast, lean implementation of core jQuery for server-side HTML scraping |
| **Database** | [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3) | Fastest and most robust SQLite3 library for Node.js |
| **Scheduler** | [`node-cron`](https://github.com/kelektiv/node-cron) | Background task scheduler for recurring uptime checks |
| **API Server** | Node.js native `http` | Zero-overhead, lightweight HTTP metrics server |
| **Containerization** | Docker & Alpine Linux | Multi-stage, non-root `node:20-alpine` build |

---

## 📁 Project Structure

```text
telegram-bot/
├── .env.example              # Sample environment configuration
├── .gitignore                # Git ignore rules (node_modules, data, env)
├── .dockerignore             # Docker build context exclusions
├── Dockerfile                # Production Dockerfile (Alpine + dumb-init)
├── docker-compose.yml        # Docker Compose configuration with healthcheck
├── package.json              # Project dependencies and npm scripts
├── README.md                 # Complete documentation
├── data/                     # Persistent SQLite storage directory (auto-created)
│   └── bot.db                # SQLite database (WAL mode)
├── src/
│   ├── index.js              # Application entry point & graceful shutdown
│   ├── config/
│   │   └── env.js            # Environment validation & dotenv loader
│   ├── db/
│   │   └── database.js       # SQLite connection, schema, and query helpers
│   ├── services/
│   │   ├── sslChecker.js     # Native TLS certificate inspection
│   │   ├── auditor.js        # Latency measurement & HTML metadata parser
│   │   └── monitor.js        # node-cron recurring uptime monitoring engine
│   ├── bot/
│   │   └── bot.js            # grammY commands, callback queries, and keyboards
│   └── api/
│       └── statsServer.js    # CORS-enabled HTTP REST API (GET /api/stats)
└── test/
    ├── database.test.js      # Unit tests for SQLite storage layer
    ├── auditor.test.js       # Unit tests for URL normalizer & SSL logic
    ├── statsServer.test.js   # Integration tests for Stats API endpoint
    └── bot.test.js           # Unit tests for report formatting & keyboards
```

---

## 🚀 Quick Start Guide

### Prerequisites
- [Node.js 20+ LTS](https://nodejs.org/) installed
- Telegram account to register a bot via [@BotFather](https://t.me/BotFather)

### Local Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/web-audit-uptime-bot.git
   cd web-audit-uptime-bot
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set your `BOT_TOKEN`:
   ```env
   BOT_TOKEN=123456789:AAYourTelegramBotTokenHere
   PORT=3000
   ```

4. **Start the application:**
   ```bash
   # Production mode
   npm start

   # Development mode with auto-reload
   npm run dev
   ```

### Running Tests

The test suite utilizes Node's native test runner (`node:test`):

```bash
npm test
```

All 18 automated tests across database operations, URL parsing, SSL logic, bot formatting, and HTTP endpoints will execute and display tap results.

---

## 🐳 Docker Deployment

The application includes a production-tuned `Dockerfile` and `docker-compose.yml` with SQLite volume persistence and container health checks.

### Running with Docker Compose (Recommended)

```bash
# 1. Ensure .env has your BOT_TOKEN configured
# 2. Build and run in detached mode
docker compose up -d --build

# 3. View container logs
docker compose logs -f

# 4. Stop containers
docker compose down
```

---

## ⚙️ Configuration (.env)

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `BOT_TOKEN` | `string` | *(Required)* | Telegram Bot token provided by `@BotFather` |
| `PORT` | `number` | `3000` | Port for the lightweight Stats REST API |
| `DATABASE_PATH` | `string` | `./data/bot.db` | Local path for SQLite storage file |
| `CRON_SCHEDULE` | `string` | `*/5 * * * *` | Cron expression for uptime check cycle |
| `MAX_MONITORS_PER_USER` | `number` | `5` | Maximum active monitored domains per user |
| `REQUEST_TIMEOUT_MS` | `number` | `10000` | HTTP fetch abort timeout in milliseconds |
| `SSL_TIMEOUT_MS` | `number` | `5000` | TLS socket connection timeout in milliseconds |
| `USER_AGENT` | `string` | `WebAuditBot/1.0` | Custom HTTP User-Agent header for audits |

---

## 🤖 Bot Usage & Telegram Flow

### 1. `/start` & Deep-Linking
Supports deep-linking parameters:
- Typing `/start` displays the welcome message and instructions.
- Visiting via `https://t.me/YourBot?start=portfolio` displays a tailored greeting welcoming visitors from your portfolio showcase!

### 2. Website Audit
Send any URL or domain:
```text
github.com
https://react.dev
my-portfolio-site.vercel.app
```
The bot responds with:
- ⚡ **Availability:** `🟢 ONLINE (200 OK)`
- 📶 **Latency:** `42ms`
- 🖥 **Server Header:** `cloudflare`
- 🔒 **SSL / TLS Certificate:** Valid issuer, expiration date, and days left
- 📄 **Page Metadata:** Parsed `<title>` and `<meta name="description">`
- 🕒 **Timestamp:** UTC audit time
- 💼 **Portfolio Signature Footer**

### 3. Inline Actions
- **`🔄 Recheck`**: Dynamically re-runs the audit in-place without cluttering chat history.
- **`🔔 Monitor Uptime`**: Adds the domain to automated 5-minute health checks.
- **`/list`**: Lists all your monitored websites with their current status and a single-tap `❌ Remove` button for each.

---

## 📊 Portfolio Live Stats API

To showcase live bot metrics directly on your portfolio website or dashboard, the bot serves `GET /api/stats` on port `3000` with CORS pre-configured.

### Endpoint: `GET /api/stats`

**Sample Response:**
```json
{
  "status": "online",
  "totalAudits": 142,
  "activeMonitors": 38,
  "uniqueWebsitesMonitored": 27,
  "uptimeSeconds": 86420,
  "timestamp": "2026-11-29T21:00:00.000Z"
}
```

### Frontend Integration Example (Vanilla JS / React)

```javascript
// Fetch live bot stats in your portfolio website
async function fetchBotMetrics() {
  try {
    const res = await fetch('http://your-server-ip:3000/api/stats');
    const data = await res.json();
    console.log(`Bot has audited ${data.totalAudits} websites and is monitoring ${data.activeMonitors} hosts!`);
  } catch (err) {
    console.error('Could not fetch bot metrics:', err);
  }
}
```

---

## 🛡 Resilience & Production Readiness

- **Anti-Spam Throttling:** Equipped with `@grammyjs/ratelimiter` enforcing 5 actions / 10s per user with polite alert feedback.
- **Fail-Safe Probing:** The uptime monitor uses `HEAD` requests for optimal efficiency, automatically falling back to `GET` if servers reject `HEAD` with `405 Method Not Allowed` or `403 Forbidden`.
- **Zero-Downtime SQLite (WAL):** SQLite operates with `PRAGMA journal_mode = WAL`, ensuring simultaneous readers and writers do not lock the database.
- **Signal Handling:** Listens to `SIGINT` and `SIGTERM` signals, gracefully terminating Telegram long-polling, stopping cron timers, closing HTTP sockets, and closing the database file without corruption.

---

## 👤 Author & Credits

Designed and built by **Reza** as a demonstration of clean Node.js system architecture, microservice communication, and resilient Telegram bot engineering.

Licensed under the [MIT License](LICENSE).
