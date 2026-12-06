import {
  loginUser,
  logoutAllSessions,
  logoutSession,
  refreshSession,
  registerUser,
} from '../services/auth.service.js';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
} from '../utils/tokens.js';

function getRequestContext(req) {
  return {
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    userAgent: req.get('user-agent') || null,
  };
}

export async function register(req, res, next) {
  try {
    const result = await registerUser({
      ...req.body,
      ...getRequestContext(req),
    });

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

    return res.status(201).json({
      success: true,
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const result = await loginUser({
      ...req.body,
      ...getRequestContext(req),
    });

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

    return res.status(200).json({
      success: true,
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await refreshSession({
      refreshToken,
      ...getRequestContext(req),
    });

    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());

    return res.status(200).json({
      success: true,
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await logoutSession({
      refreshToken,
      actorId: req.user?.id || null,
      ipAddress: req.ip || null,
    });

    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (err) {
    return next(err);
  }
}

export async function logoutAll(req, res, next) {
  try {
    const revokedCount = await logoutAllSessions({
      userId: req.user.id,
      ipAddress: req.ip || null,
    });

    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    return res.status(200).json({
      success: true,
      message: 'All active sessions invalidated',
      revokedCount,
    });
  } catch (err) {
    return next(err);
  }
}
