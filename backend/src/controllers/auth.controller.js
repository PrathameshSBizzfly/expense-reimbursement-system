import { env } from '../config/env.js';
import { AUTH_COOKIE } from '../middleware/auth.js';
import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

function cookieOptions() {
  return {
    httpOnly: true, // JavaScript in the browser can never read the token (XSS protection)
    sameSite: 'strict', // not sent on cross-site requests (CSRF protection)
    secure: env.isProduction, // HTTPS only in production
    path: '/',
  };
}

function expiryMs(expiresIn) {
  const match = /^(\d+)([smhd])$/.exec(String(expiresIn));
  if (!match) return 8 * 60 * 60 * 1000;
  const unit = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
  return Number(match[1]) * unit;
}

export async function login(req, res) {
  const { email, password } = req.validated.body;
  const { user, token } = await authService.login(email, password);
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions(), maxAge: expiryMs(env.jwtExpiresIn) });
  sendSuccess(res, { user }, { message: 'Logged in successfully' });
}

export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions());
  sendSuccess(res, null, { message: 'Logged out' });
}

export function me(req, res) {
  sendSuccess(res, { user: req.user });
}
