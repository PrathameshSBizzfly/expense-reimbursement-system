/**
 * Low-level email sending through Gmail SMTP (Nodemailer).
 * Credentials come only from environment variables and never reach the frontend.
 */
import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

let transporter = null;
let testTransport = null;

export function isEmailConfigured() {
  return Boolean(testTransport || (env.smtp.user && env.smtp.pass));
}

function getTransporter() {
  if (testTransport) return testTransport;
  if (!isEmailConfigured()) return null;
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
  return `"${env.appName}" <${env.smtp.user}>`;
}

/**
 * Turns an SMTP/Nodemailer error into a short, safe description.
 * Raw server responses can contain account details, so they are never shown to users.
 */
export function describeEmailError(error) {
  const code = error?.code || '';
  if (error?.message === 'EMAIL_NOT_CONFIGURED') return 'Email service is not configured (SMTP_USER / SMTP_PASS missing)';
  if (code === 'EAUTH' || error?.responseCode === 535) return 'Email server rejected the login (check the Gmail App Password)';
  if (['ECONNECTION', 'ESOCKET', 'ECONNREFUSED', 'ENOTFOUND', 'EDNS'].includes(code)) return 'Could not connect to the email server';
  if (code === 'ETIMEDOUT' || code === 'ETIMEOUT') return 'The email server did not respond in time';
  if (code === 'EENVELOPE' || error?.responseCode === 550 || error?.responseCode === 553) return 'The recipient address was rejected';
  if (error?.responseCode === 454 || error?.responseCode === 421) return 'The email server is temporarily limiting messages';
  return 'Email delivery failed';
}

/** Sends one message. Throws on failure (callers decide how to record/retry). */
export async function sendMail({ to, subject, html, text }) {
  const transport = getTransporter();
  if (!transport) throw new Error('EMAIL_NOT_CONFIGURED');
  return transport.sendMail({ from: fromAddress(), to, subject, html, text });
}

/** Checks that the SMTP server is reachable and the credentials are accepted. */
export async function verifyEmailConnection() {
  const transport = getTransporter();
  if (!transport) return { configured: false, ok: false, message: describeEmailError(new Error('EMAIL_NOT_CONFIGURED')) };
  try {
    if (typeof transport.verify === 'function') await transport.verify();
    return { configured: true, ok: true, message: 'Connected to the email server' };
  } catch (error) {
    return { configured: true, ok: false, message: describeEmailError(error) };
  }
}
