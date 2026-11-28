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

// Public invitation endpoints (validate / accept): limits token guessing.
export const invitationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.inviteRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: 'Too many attempts. Please wait a few minutes and try again.' },
  },
});

// Admin "resend invitation": prevents accidentally (or deliberately) flooding someone's inbox.
export const resendInvitationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.inviteRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: { message: 'Too many invitations sent recently. Please wait a few minutes.' },
  },
});
