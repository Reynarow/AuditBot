import tls from 'node:tls';
import config from '../config/env.js';

/**
 * Strips protocol, port, path, and query parameters to extract a pure hostname.
 * @param {string} input
 * @returns {string} Clean hostname
 */
export function extractHostname(input) {
  if (!input) return '';
  let str = input.trim();
  // Add temporary protocol if missing so URL parser works correctly
  if (!/^https?:\/\//i.test(str)) {
    str = 'https://' + str;
  }
  try {
    const parsed = new URL(str);
    return parsed.hostname.toLowerCase();
  } catch {
    return str.replace(/^https?:\/\//i, '').split('/')[0].split(':')[0].toLowerCase();
  }
}

/**
 * Checks the SSL/TLS certificate for a given hostname on port 443.
 *
 * @param {string} hostname Target domain or hostname
 * @param {number} [timeoutMs=config.sslTimeoutMs] Timeout in milliseconds
 * @returns {Promise<{
 *   valid: boolean,
 *   issuer: string|null,
 *   validFrom: string|null,
 *   validTo: string|null,
 *   daysRemaining: number|null,
 *   error: string|null
 * }>}
 */
export async function checkSSL(hostname, timeoutMs = config.sslTimeoutMs) {
  const host = extractHostname(hostname);

  if (!host) {
    return {
      valid: false,
      issuer: null,
      validFrom: null,
      validTo: null,
      daysRemaining: null,
      error: 'Invalid hostname provided',
    };
  }

  return new Promise((resolve) => {
    let resolved = false;

    const finish = (result) => {
      if (!resolved) {
        resolved = true;
        resolve(result);
      }
    };

    const options = {
      host,
      port: 443,
      servername: host,
      rejectUnauthorized: false, // Allows inspecting expired or invalid cert details
      timeout: timeoutMs,
    };

    let socket;
    try {
      socket = tls.connect(options, () => {
        try {
          const cert = socket.getPeerCertificate();

          if (!cert || Object.keys(cert).length === 0) {
            socket.destroy();
            return finish({
              valid: false,
              issuer: null,
              validFrom: null,
              validTo: null,
              daysRemaining: null,
              error: 'No peer SSL certificate presented',
            });
          }

          const validTo = cert.valid_to ? new Date(cert.valid_to).toISOString() : null;
          const validFrom = cert.valid_from ? new Date(cert.valid_from).toISOString() : null;
          const daysRemaining = validTo
            ? Math.floor((new Date(validTo).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
            : null;

          // Resolve issuer name nicely
          const issuerName =
            cert.issuer?.O ||
            cert.issuer?.CN ||
            (typeof cert.issuer === 'string' ? cert.issuer : 'Unknown Issuer');

          const isAuthorized = socket.authorized === true;
          const hasExpired = daysRemaining !== null && daysRemaining <= 0;

          const error = !isAuthorized
            ? socket.authorizationError || (hasExpired ? 'Certificate expired' : 'Untrusted Certificate Authority')
            : hasExpired
              ? 'Certificate expired'
              : null;

          const valid = isAuthorized && !hasExpired;

          socket.destroy();
          return finish({
            valid,
            issuer: issuerName,
            validFrom,
            validTo,
            daysRemaining,
            error,
          });
        } catch (err) {
          socket.destroy();
          return finish({
            valid: false,
            issuer: null,
            validFrom: null,
            validTo: null,
            daysRemaining: null,
            error: err.message,
          });
        }
      });

      socket.on('timeout', () => {
        socket.destroy();
        finish({
          valid: false,
          issuer: null,
          validFrom: null,
          validTo: null,
          daysRemaining: null,
          error: `SSL handshake timed out after ${timeoutMs}ms`,
        });
      });

      socket.on('error', (err) => {
        socket.destroy();
        finish({
          valid: false,
          issuer: null,
          validFrom: null,
          validTo: null,
          daysRemaining: null,
          error: err.code === 'ENOTFOUND' ? 'Domain not found' : err.message,
        });
      });
    } catch (err) {
      if (socket) socket.destroy();
      finish({
        valid: false,
        issuer: null,
        validFrom: null,
        validTo: null,
        daysRemaining: null,
        error: err.message,
      });
    }
  });
}
