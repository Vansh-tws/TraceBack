import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { serializeUser, USER_AUTH_INCLUDE } from '../utils/userSerializer.js';

/**
 * Verifies the Bearer JWT access token, ensures the user still exists and is active,
 * and attaches the serialized user (with live DB roles & permissions) to `req.user`.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return next(new ApiError(401, 'Authentication required'));
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(new ApiError(401, 'Invalid or expired access token'));
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: USER_AUTH_INCLUDE,
    });

    if (!user) {
      return next(new ApiError(401, 'User account not found'));
    }

    if (!user.isActive) {
      return next(new ApiError(403, 'Account is deactivated. Contact an administrator.'));
    }

    req.user = serializeUser(user);
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Enforces that the authenticated user holds at least one of `allowedRoles`.
 */
export function requireRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      return next(new ApiError(403, 'Insufficient role privileges'));
    }

    return next();
  };
}

/**
 * Enforces that the authenticated user holds all `requiredPermissions`.
 */
export function requirePermissions(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const missing = requiredPermissions.filter(
      (perm) => !req.user.permissions.includes(perm)
    );

    if (missing.length > 0) {
      return next(new ApiError(403, 'Insufficient permissions'));
    }

    return next();
  };
}
