import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const REFRESH_COOKIE_NAME = 'traceback_refresh_token';

/**
 * Parses compact duration strings like `15m`, `7d`, `24h` into milliseconds.
 */
export function parseDurationMs(durationStr) {
  const match = /^(\d+)([smhd])$/.exec(String(durationStr || '').trim());
  if (!match) return 7 * 24 * 60 * 60 * 1000;

  const value = Number(match[1]);
  const unitMs = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  }[match[2]];

  return value * unitMs;
}

/**
 * Hashes an opaque or JWT refresh token before persisting to PostgreSQL.
 */
export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Signs a short-lived JWT access token.
 */
export function signAccessToken({ userId, roles }) {
  return jwt.sign(
    {
      sub: userId,
      roles,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    }
  );
}

/**
 * Signs a refresh token with a unique jti so rotation always produces a distinct hash.
 */
export function signRefreshToken({ userId }) {
  return jwt.sign(
    {
      sub: userId,
      jti: crypto.randomUUID(),
      type: 'refresh',
    },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    }
  );
}

/**
 * Verifies a JWT access token and returns its payload.
 */
export function verifyAccessToken(token) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  if (payload.type !== 'access' || !payload.sub) {
    throw new Error('Invalid access token type');
  }
  return payload;
}

/**
 * Verifies a JWT refresh token and returns its payload.
 */
export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
  if (payload.type !== 'refresh' || !payload.sub) {
    throw new Error('Invalid refresh token type');
  }
  return payload;
}

/**
 * Cookie options for storing the refresh token safely across cross-origin deployments.
 */
export function getRefreshCookieOptions() {
  const isProduction = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api/v1/auth',
    maxAge: parseDurationMs(env.JWT_REFRESH_EXPIRES_IN),
  };
}

/**
 * Matching options (without maxAge) for clearing the refresh token cookie.
 */
export function getClearRefreshCookieOptions() {
  const { maxAge: _ignored, ...options } = getRefreshCookieOptions();
  return options;
}
