import * as cheerio from 'cheerio';
import config from '../config/env.js';
import { checkSSL, type SSLCheckResult } from './sslChecker.js';

export interface NormalizedUrl {
  url: string;
  hostname: string;
}

export interface AuditMetadata {
  title: string | null;
  description: string | null;
  ogImage: string | null;
  canonical: string | null;
  robots: string | null;
}

export interface SecurityHeaders {
  hsts: boolean;
  csp: boolean;
  xFrameOptions: boolean;
  xContentTypeOptions: boolean;
  referrerPolicy: boolean;
}

export type ScoreGrade = 'A' | 'B' | 'C' | 'D' | 'F';

export interface AuditScore {
  total: number;
  grade: ScoreGrade;
}

export interface AuditReport {
  url: string;
  finalUrl: string;
  redirected: boolean;
  hostname: string;
  online: boolean;
  statusCode: number | null;
  statusText: string | null;
  latencyMs: number;
  server: string;
  meta: AuditMetadata;
  security: SecurityHeaders;
  ssl: SSLCheckResult;
  score: AuditScore;
  auditedAt: string;
  error: string | null;
}

/**
 * Evaluates a website audit report into a 0-100 health score and letter grade.
 */
export function calculateAuditScore(params: {
  online: boolean;
  latencyMs: number;
  ssl: SSLCheckResult;
  meta: AuditMetadata;
  security: SecurityHeaders;
}): AuditScore {
  let total = 0;

  if (params.online) {
    total += 35;
    if (params.latencyMs < 300) total += 15;
    else if (params.latencyMs < 700) total += 10;
    else if (params.latencyMs < 1500) total += 5;
  }

  if (params.ssl.valid) {
    total += 15;
    if (params.ssl.daysRemaining !== null && params.ssl.daysRemaining > 14) {
      total += 5;
    }
  }

  if (params.meta.title) total += 5;
  if (params.meta.description) total += 5;

  const secFlags = [
    params.security.hsts,
    params.security.csp,
    params.security.xFrameOptions,
    params.security.xContentTypeOptions,
    params.security.referrerPolicy,
  ];
  total += secFlags.filter(Boolean).length * 4;

  const clamped = Math.max(0, Math.min(100, total));
  const grade: ScoreGrade =
    clamped >= 90 ? 'A' : clamped >= 75 ? 'B' : clamped >= 60 ? 'C' : clamped >= 40 ? 'D' : 'F';

  return { total: clamped, grade };
}

export interface AuditOptions {
  timeoutMs?: number;
}

/**
 * Normalizes input text into a valid HTTP/HTTPS URL and clean hostname.
 */
export function normalizeUrl(input: string): NormalizedUrl {
  if (!input) {
    throw new Error('URL or domain cannot be empty');
  }

  let trimmed = input.trim();

  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = 'https://' + trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const hostname = parsed.hostname.toLowerCase();

    if (!hostname || (!hostname.includes('.') && hostname !== 'localhost')) {
      throw new Error(`Invalid domain name: "${input}"`);
    }

    return {
      url: parsed.href,
      hostname,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid URL format "${input}": ${message}`);
  }
}

/**
 * Audits a given website: measures latency, checks HTTP response, parses HTML metadata via cheerio,
 * and runs an SSL certificate analysis.
 */
export async function auditWebsite(
  input: string,
  options: AuditOptions = {}
): Promise<AuditReport> {
  const timeoutMs = options.timeoutMs || config.requestTimeoutMs;
  const { url, hostname } = normalizeUrl(input);

  const startTime = performance.now();
  let statusCode: number | null = null;
  let statusText: string | null = null;
  let server = 'Unknown';
  let title: string | null = null;
  let description: string | null = null;
  let ogImage: string | null = null;
  let canonical: string | null = null;
  let robots: string | null = null;
  let finalUrl = url;
  let redirected = false;
  let security: SecurityHeaders = {
    hsts: false,
    csp: false,
    xFrameOptions: false,
    xContentTypeOptions: false,
    referrerPolicy: false,
  };
  let online = false;
  let fetchError: string | null = null;
  let latencyMs = 0;

  const [httpResult, sslResult] = await Promise.allSettled([
    (async () => {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': config.userAgent,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'follow',
      });

      const elapsed = Math.round(performance.now() - startTime);
      statusCode = response.status;
      statusText = response.statusText;
      finalUrl = response.url || url;
      redirected = Boolean(response.redirected) || finalUrl !== url;
      server = response.headers.get('server') || 'Hidden / Cloudflare / Proxy';
      online = statusCode >= 200 && statusCode < 400;

      security = {
        hsts: Boolean(response.headers.get('strict-transport-security')),
        csp: Boolean(response.headers.get('content-security-policy')),
        xFrameOptions: Boolean(response.headers.get('x-frame-options')),
        xContentTypeOptions: Boolean(response.headers.get('x-content-type-options')),
        referrerPolicy: Boolean(response.headers.get('referrer-policy')),
      };

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
        const html = await response.text();
        const $ = cheerio.load(html);

        title = $('title').first().text().trim() || null;
        description =
          $('meta[name="description" i]').attr('content')?.trim() ||
          $('meta[property="og:description" i]').attr('content')?.trim() ||
          $('meta[name="twitter:description" i]').attr('content')?.trim() ||
          null;

        ogImage =
          $('meta[property="og:image" i]').attr('content')?.trim() ||
          $('meta[name="twitter:image" i]').attr('content')?.trim() ||
          null;

        canonical = $('link[rel="canonical" i]').attr('href')?.trim() || null;
        robots = $('meta[name="robots" i]').attr('content')?.trim() || null;

        if (description && description.length > 200) {
          description = description.slice(0, 197) + '...';
        }
        if (title && title.length > 100) {
          title = title.slice(0, 97) + '...';
        }
      }

      return { elapsed };
    })(),
    checkSSL(hostname, config.sslTimeoutMs),
  ]);

  if (httpResult.status === 'fulfilled') {
    latencyMs = httpResult.value.elapsed;
  } else {
    latencyMs = Math.round(performance.now() - startTime);
    const reason = httpResult.reason as Error | undefined;
    fetchError =
      reason?.name === 'TimeoutError'
        ? `HTTP request timed out after ${timeoutMs}ms`
        : reason?.message || 'Connection failed';
    online = false;
  }

  const sslData: SSLCheckResult =
    sslResult.status === 'fulfilled'
      ? sslResult.value
      : {
          valid: false,
          issuer: null,
          validFrom: null,
          validTo: null,
          daysRemaining: null,
          error:
            (sslResult.reason instanceof Error ? sslResult.reason.message : null) ||
            'SSL inspection failed',
        };

  const meta: AuditMetadata = {
    title,
    description,
    ogImage,
    canonical,
    robots,
  };

  const score = calculateAuditScore({
    online,
    latencyMs,
    ssl: sslData,
    meta,
    security,
  });

  return {
    url,
    finalUrl,
    redirected,
    hostname,
    online,
    statusCode,
    statusText,
    latencyMs,
    server,
    meta,
    security,
    ssl: sslData,
    score,
    auditedAt: new Date().toISOString(),
    error: fetchError,
  };
}
