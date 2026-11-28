import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

// Slows down password guessing: N failed login attempts per IP every 15 minutes.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.authRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    error: { message: 'Too many login attempts. Please try again in 15 minutes.' },
  },
});
