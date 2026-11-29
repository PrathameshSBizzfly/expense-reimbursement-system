/**
 * Low-level email sending. Two providers:
 *  - Brevo HTTP API, when BREVO_API_KEY is set. Uses HTTPS, so it works on hosts that
 *    block SMTP ports (Render's free plan blocks 25/465/587).
 *  - Gmail SMTP via Nodemailer otherwise (local development).
 * Credentials come only from environment variables and never reach the frontend.
 */
import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

let transporter = null;
let testTransport = null;

const BREVO_API = 'https://api.brevo.com/v3';
const BREVO_TIMEOUT_MS = 20_000;

function usesBrevo() {
  return !testTransport && Boolean(env.brevoApiKey);
}

export function isEmailConfigured() {
  return Boolean(testTransport || env.brevoApiKey || (env.smtp.user && env.smtp.pass));
}

function getTransporter() {
  if (testTransport) return testTransport;
  if (!env.smtp.user || !env.smtp.pass) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure, // true for port 465 (SSL), false for 587 (STARTTLS)
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return transporter;
}

/** Tests replace the real SMTP transport with an in-memory fake. */
export function setTransportForTesting(fake) {
  testTransport = fake;
}

export function fromAddress() {
  if (env.smtp.from) return env.smtp.from;
  return `"${env.appName}" <${env.smtp.user || env.supportEmail}>`;
}

/** Splits 'Name <email@x.com>' (or a bare address) into Brevo's { name, email } shape. */
export function parseSender(from) {
  const match = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(from || '');
  if (match) return { name: match[1].trim() || env.appName, email: match[2].trim() };
  return { name: env.appName, email: (from || '').trim() };
}

/** Calls the Brevo API. Errors get a `code` so describeEmailError() can explain them. */
async function brevoRequest(pathname, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`${BREVO_API}${pathname}`, {
      method,
      headers: { 'api-key': env.brevoApiKey, accept: 'application/json', 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(BREVO_TIMEOUT_MS),
    });
  } catch (cause) {
    const error = new Error('Brevo request failed');
    error.code = cause?.name === 'TimeoutError' ? 'ETIMEDOUT' : 'ECONNECTION';
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(`Brevo API error ${response.status}`);
    error.code = 'EBREVO';
    error.status = response.status;
    error.brevoCode = data?.code;
    throw error;
  }
  return data;
}

/**
 * Turns an SMTP/Nodemailer error into a short, safe description.
 * Raw server responses can contain account details, so they are never shown to users.
 */
export function describeEmailError(error) {
  const code = error?.code || '';
  if (error?.message === 'EMAIL_NOT_CONFIGURED') {
    return 'Email service is not configured (set BREVO_API_KEY, or SMTP_USER / SMTP_PASS)';
  }
  if (code === 'EBREVO') {
    if (error.status === 401) return 'Email service rejected the API key (check BREVO_API_KEY)';
    if (error.status === 403) return 'Email API key lacks permission or the Brevo account is not activated yet';
    if (error.status === 429) return 'The email service is temporarily limiting messages';
    if (error.status === 400) return 'Email service rejected the message (check the sender is verified in Brevo)';
    if (error.status >= 500) return 'The email service is temporarily unavailable';
    return 'Email delivery failed';
  }
  if (code === 'EAUTH' || error?.responseCode === 535) return 'Email server rejected the login (check the Gmail App Password)';
  if (['ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'ENOTFOUND', 'EDNS'].includes(code)) return 'Could not connect to the email server';
  if (code === 'ETIMEDOUT' || code === 'ETIMEOUT') return 'The email server did not respond in time';
  if (code === 'EENVELOPE' || error?.responseCode === 550 || error?.responseCode === 553) return 'The recipient address was rejected';
  if (error?.responseCode === 454 || error?.responseCode === 421) return 'The email server is temporarily limiting messages';
  return 'Email delivery failed';
}

/** Sends one message. Throws on failure (callers decide how to record/retry). */
export async function sendMail({ to, subject, html, text }) {
  if (usesBrevo()) {
    return brevoRequest('/smtp/email', {
      method: 'POST',
      body: {
        sender: parseSender(fromAddress()),
        to: [{ email: to }],
        subject,
        htmlContent: html,
        ...(text && { textContent: text }),
      },
    });
  }
  const transport = getTransporter();
  if (!transport) throw new Error('EMAIL_NOT_CONFIGURED');
  return transport.sendMail({ from: fromAddress(), to, subject, html, text });
}

/** Checks that the email service is reachable and the credentials are accepted. */
export async function verifyEmailConnection() {
  if (usesBrevo()) {
    try {
      // Reading transactional stats only needs the "Transactional email" permission.
      await brevoRequest('/smtp/statistics/aggregatedReport?days=1');
      return { configured: true, ok: true, message: 'Connected to the Brevo email API' };
    } catch (error) {
      return { configured: true, ok: false, message: describeEmailError(error) };
    }
  }
  const transport = getTransporter();
  if (!transport) return { configured: false, ok: false, message: describeEmailError(new Error('EMAIL_NOT_CONFIGURED')) };
  try {
    if (typeof transport.verify === 'function') await transport.verify();
    return { configured: true, ok: true, message: 'Connected to the email server' };
  } catch (error) {
    return { configured: true, ok: false, message: describeEmailError(error) };
  }
}
