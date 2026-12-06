import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import {
  hashToken,
  parseDurationMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';
import { serializeUser, USER_AUTH_INCLUDE } from '../utils/userSerializer.js';
import { recordAuditLog } from './audit.service.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'production' ? 12 : 10;

async function issueSessionTokens({ user, ipAddress, userAgent, tx = prisma }) {
  const serialized = serializeUser(user);
  const accessToken = signAccessToken({
    userId: serialized.id,
    roles: serialized.roles,
  });
  const refreshToken = signRefreshToken({ userId: serialized.id });
  const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));

  await tx.refreshToken.create({
    data: {
      userId: serialized.id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    },
  });

  return {
    user: serialized,
    accessToken,
    refreshToken,
  };
}

/**
 * Registers a Student or Faculty user, assigns their base role, and issues initial tokens.
 */
export async function registerUser({
  email,
  password,
  fullName,
  role,
  department,
  campusId,
  ipAddress,
  userAgent,
}) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  if (campusId) {
    const existingCampusId = await prisma.user.findUnique({ where: { campusId } });
    if (existingCampusId) {
      throw new ApiError(409, 'An account with this Campus ID already exists');
    }
  }

  const targetRole = await prisma.role.findUnique({ where: { code: role } });
  if (!targetRole) {
    throw new ApiError(500, `Role ${role} is not configured. Run database seed first.`);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  return prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        email,
        fullName,
        passwordHash,
        department: department || null,
        campusId: campusId || null,
        userRoles: {
          create: {
            roleId: targetRole.id,
          },
        },
      },
      include: USER_AUTH_INCLUDE,
    });

    await recordAuditLog({
      actorId: createdUser.id,
      action: 'AUTH_REGISTER',
      entityType: 'user',
      entityId: createdUser.id,
      metadata: { role },
      ipAddress,
      tx,
    });

    return issueSessionTokens({
      user: createdUser,
      ipAddress,
      userAgent,
      tx,
    });
  });
}

/**
 * Authenticates a user by email and password, verifying active account status.
 */
export async function loginUser({ email, password, ipAddress, userAgent }) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: USER_AUTH_INCLUDE,
  });

  if (!user) {
    await recordAuditLog({
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'user',
      metadata: { email, reason: 'USER_NOT_FOUND' },
      ipAddress,
    });
    throw new ApiError(401, 'Invalid email or password');
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    await recordAuditLog({
      actorId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'user',
      entityId: user.id,
      metadata: { reason: 'INVALID_PASSWORD' },
      ipAddress,
    });
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    await recordAuditLog({
      actorId: user.id,
      action: 'AUTH_LOGIN_BLOCKED_INACTIVE',
      entityType: 'user',
      entityId: user.id,
      ipAddress,
    });
    throw new ApiError(403, 'Account is deactivated. Contact an administrator.');
  }

  return prisma.$transaction(async (tx) => {
    await recordAuditLog({
      actorId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'user',
      entityId: user.id,
      ipAddress,
      tx,
    });

    return issueSessionTokens({
      user,
      ipAddress,
      userAgent,
      tx,
    });
  });
}

/**
 * Validates and rotates a refresh token. Revokes all user sessions on token reuse.
 */
export async function refreshSession({ refreshToken, ipAddress, userAgent }) {
  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token missing');
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const tokenHash = hashToken(refreshToken);
  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: USER_AUTH_INCLUDE,
      },
    },
  });

  if (!storedToken) {
    throw new ApiError(401, 'Session not found');
  }

  // Detect refresh token reuse: revoke all active sessions for this user.
  if (storedToken.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: storedToken.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await recordAuditLog({
      actorId: storedToken.userId,
      action: 'AUTH_REFRESH_REUSE_DETECTED',
      entityType: 'user',
      entityId: storedToken.userId,
      ipAddress,
    });
    throw new ApiError(401, 'Session invalidated due to token reuse');
  }

  if (storedToken.expiresAt <= new Date()) {
    throw new ApiError(401, 'Refresh token expired');
  }

  if (!storedToken.user || !storedToken.user.isActive || storedToken.user.id !== payload.sub) {
    throw new ApiError(403, 'Account is deactivated or invalid');
  }

  return prisma.$transaction(async (tx) => {
    await tx.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    return issueSessionTokens({
      user: storedToken.user,
      ipAddress,
      userAgent,
      tx,
    });
  });
}

/**
 * Revokes the presented refresh token on logout.
 */
export async function logoutSession({ refreshToken, actorId, ipAddress }) {
  if (!refreshToken) return;

  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (stored && !stored.revokedAt) {
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    await recordAuditLog({
      actorId: actorId || stored.userId,
      action: 'AUTH_LOGOUT',
      entityType: 'user',
      entityId: stored.userId,
      ipAddress,
    });
  }
}

/**
 * Revokes all active refresh tokens for a user.
 */
export async function logoutAllSessions({ userId, ipAddress }) {
  const result = await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  await recordAuditLog({
    actorId: userId,
    action: 'AUTH_LOGOUT_ALL',
    entityType: 'user',
    entityId: userId,
    metadata: { revokedCount: result.count },
    ipAddress,
  });

  return result.count;
}
