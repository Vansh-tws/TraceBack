import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/**
 * Rate limiter protecting authentication endpoints from credential stuffing and abuse.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 200 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
  },
});
