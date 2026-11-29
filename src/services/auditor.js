import * as cheerio from 'cheerio';
import config from '../config/env.js';
import { checkSSL, extractHostname } from './sslChecker.js';

/**
 * Normalizes input text into a valid HTTP/HTTPS URL and clean hostname.
 * @param {string} input
 * @returns {{ url: string, hostname: string }}
 */
export function normalizeUrl(input) {
  if (!input) {
    throw new Error('URL or domain cannot be empty');
  }

  let trimmed = input.trim();

  // Strip leading/trailing slashes or spaces
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = 'https://' + trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const hostname = parsed.hostname.toLowerCase();

    // Basic domain validation
    if (!hostname || !hostname.includes('.') && hostname !== 'localhost') {
      throw new Error(`Invalid domain name: "${input}"`);
    }

    return {
      url: parsed.href,
      hostname,
    };
  } catch (err) {
    throw new Error(`Invalid URL format "${input}": ${err.message}`);
  }
}

/**
 * Audits a given website: measures latency, checks HTTP response, parses HTML metadata via cheerio,
 * and runs an SSL certificate analysis.
 *
 * @param {string} input URL or domain name
 * @param {object} [options]
 * @param {number} [options.timeoutMs]
 * @returns {Promise<{
 *   url: string,
 *   hostname: string,
 *   online: boolean,
 *   statusCode: number|null,
 *   statusText: string|null,
 *   latencyMs: number,
 *   server: string,
 *   meta: {
 *     title: string|null,
 *     description: string|null,
 *     ogImage: string|null
 *   },
 *   ssl: {
 *     valid: boolean,
 *     issuer: string|null,
 *     validFrom: string|null,
 *     validTo: string|null,
 *     daysRemaining: number|null,
 *     error: string|null
 *   },
 *   auditedAt: string,
 *   error: string|null
 * }>}
 */
export async function auditWebsite(input, options = {}) {
  const timeoutMs = options.timeoutMs || config.requestTimeoutMs;
  const { url, hostname } = normalizeUrl(input);

  const startTime = performance.now();
  let statusCode = null;
  let statusText = null;
  let server = 'Unknown';
  let title = null;
  let description = null;
  let ogImage = null;
  let online = false;
  let fetchError = null;
  let latencyMs = 0;

  // Run HTTP fetch and SSL check concurrently for optimal performance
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
      server = response.headers.get('server') || 'Hidden / Cloudflare / Proxy';

      // Status codes < 400 or valid web responses considered online
      online = statusCode >= 200 && statusCode < 400;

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

        // Truncate long descriptions to prevent message bloat
        if (description && description.length > 200) {
          description = description.slice(0, 197) + '...';
        }
        if (title && title.length > 100) {
          title = title.slice(0, 97) + '...';
        }
      }

      return { elapsed, online, statusCode, statusText, server, title, description, ogImage };
    })(),
    checkSSL(hostname, config.sslTimeoutMs),
  ]);

  if (httpResult.status === 'fulfilled') {
    latencyMs = httpResult.value.elapsed;
  } else {
    latencyMs = Math.round(performance.now() - startTime);
    fetchError = httpResult.reason?.name === 'TimeoutError'
      ? `HTTP request timed out after ${timeoutMs}ms`
      : httpResult.reason?.message || 'Connection failed';
    online = false;
  }

  const sslData =
    sslResult.status === 'fulfilled'
      ? sslResult.value
      : {
          valid: false,
          issuer: null,
          validFrom: null,
          validTo: null,
          daysRemaining: null,
          error: sslResult.reason?.message || 'SSL inspection failed',
        };

  return {
    url,
    hostname,
    online,
    statusCode,
    statusText,
    latencyMs,
    server,
    meta: {
      title,
      description,
      ogImage,
    },
    ssl: sslData,
    auditedAt: new Date().toISOString(),
    error: fetchError,
  };
}
