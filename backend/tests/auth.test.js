import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { ROLES } from '../src/constants/rbac.js';

const alphaTag = Array.from(crypto.randomBytes(4))
  .map((b) => String.fromCharCode(97 + (b % 26)))
  .join('');
const studentEmail = `24test${alphaTag}v@rbunagpur.in`;
const adminEmail = `admin.${alphaTag}@rbunagpur.in`;
const password = 'StrongPassword123!';

let studentId = null;
let adminId = null;
let studentToken = null;
let studentCookie = null;
let adminToken = null;

function extractRefreshCookie(setCookieHeader) {
  if (!Array.isArray(setCookieHeader)) return null;
  const match = setCookieHeader.find((c) => c.startsWith('traceback_refresh_token='));
  return match ? match.split(';')[0] : null;
}

describe('Milestone 2: Authentication, RBAC & Session Security', () => {
  before(async () => {
    const superAdminRole = await prisma.role.findUniqueOrThrow({
      where: { code: ROLES.SUPER_ADMIN },
    });
    const passwordHash = await bcrypt.hash(password, 10);

    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        fullName: 'Test Super Admin',
        passwordHash,
        isActive: true,
        userRoles: {
          create: { roleId: superAdminRole.id },
        },
      },
    });
    adminId = admin.id;
  });

  after(async () => {
    const ids = [studentId, adminId].filter(Boolean);
    if (ids.length > 0) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [{ actorId: { in: ids } }, { entityId: { in: ids } }],
        },
      });
      await prisma.user.deleteMany({
        where: { id: { in: ids } },
      });
    }
    await prisma.$disconnect();
  });

  it('blocks privilege escalation during self-registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: `escalate.${alphaTag}@rbunagpur.in`,
      password,
      fullName: 'Malicious User',
      role: ROLES.SUPER_ADMIN,
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('enforces @rbunagpur.in domain and student batch-surname-initial format', async () => {
    const externalRes = await request(app).post('/api/v1/auth/register').send({
      email: `student.${alphaTag}@gmail.com`,
      password,
      fullName: 'External User',
      role: ROLES.STUDENT,
    });
    assert.equal(externalRes.status, 400);

    const badStudentFmt = await request(app).post('/api/v1/auth/register').send({
      email: `vansh.${alphaTag}@rbunagpur.in`,
      password,
      fullName: 'Bad Format Student',
      role: ROLES.STUDENT,
    });
    assert.equal(badStudentFmt.status, 400);
  });

  it('registers a student, hashes password, sets HttpOnly cookie, and returns access token', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: studentEmail,
      password,
      fullName: 'Test Student',
      role: ROLES.STUDENT,
      department: 'Computer Science',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.accessToken);
    assert.equal(res.body.user.email, studentEmail);
    assert.deepEqual(res.body.user.roles, [ROLES.STUDENT]);
    assert.equal(res.body.user.passwordHash, undefined);

    studentId = res.body.user.id;
    studentToken = res.body.accessToken;
    studentCookie = extractRefreshCookie(res.headers['set-cookie']);
    assert.ok(studentCookie);
  });

  it('rejects duplicate email registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: studentEmail,
      password,
      fullName: 'Duplicate Student',
      role: ROLES.STUDENT,
    });

    assert.equal(res.status, 409);
  });

  it('enforces authentication on protected /users/me route', async () => {
    const unauth = await request(app).get('/api/v1/users/me');
    assert.equal(unauth.status, 401);

    const auth = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(auth.status, 200);
    assert.equal(auth.body.user.email, studentEmail);
  });

  it('blocks student from accessing admin user management and audit logs (RBAC)', async () => {
    const usersRes = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(usersRes.status, 403);

    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(auditRes.status, 403);

    const roleEscalateRes = await request(app)
      .patch(`/api/v1/admin/users/${studentId}/roles`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ roles: [ROLES.SUPER_ADMIN] });
    assert.equal(roleEscalateRes.status, 403);
  });

  it('rotates refresh tokens and revokes sessions on token reuse', async () => {
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [studentCookie]);

    assert.equal(refreshRes.status, 200);
    const rotatedCookie = extractRefreshCookie(refreshRes.headers['set-cookie']);
    assert.ok(rotatedCookie);
    assert.notEqual(rotatedCookie, studentCookie);

    // Reusing the old refresh cookie must fail and invalidate the session family
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [studentCookie]);
    assert.equal(reuseRes.status, 401);

    // The rotated cookie should now also be revoked due to reuse detection
    const afterReuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [rotatedCookie]);
    assert.equal(afterReuseRes.status, 401);
  });

  it('allows Super Admin to log in, update roles, deactivate user, and inspect audit logs', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password,
    });
    assert.equal(loginRes.status, 200);
    adminToken = loginRes.body.accessToken;

    // Fresh student login to obtain active token before deactivation
    const studentLogin = await request(app).post('/api/v1/auth/login').send({
      email: studentEmail,
      password,
    });
    assert.equal(studentLogin.status, 200);
    const activeStudentToken = studentLogin.body.accessToken;
    const activeStudentCookie = extractRefreshCookie(studentLogin.headers['set-cookie']);

    // Assign SECURITY_GUARD role
    const roleRes = await request(app)
      .patch(`/api/v1/admin/users/${studentId}/roles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: [ROLES.SECURITY_GUARD] });
    assert.equal(roleRes.status, 200);
    assert.deepEqual(roleRes.body.user.roles, [ROLES.SECURITY_GUARD]);

    // Deactivate student account
    const deactivateRes = await request(app)
      .patch(`/api/v1/admin/users/${studentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateRes.body.user.isActive, false);

    // Existing access token must be rejected immediately for deactivated user
    const blockedProfile = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${activeStudentToken}`);
    assert.equal(blockedProfile.status, 403);

    // Refresh cookie must also be rejected
    const blockedRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [activeStudentCookie]);
    assert.equal(blockedRefresh.status, 401);

    // Audit logs must record the role update and deactivation
    const auditRes = await request(app)
      .get('/api/v1/admin/audit-logs?limit=20')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(auditRes.status, 200);
    const actions = auditRes.body.items.map((item) => item.action);
    assert.ok(actions.includes('ADMIN_USER_ROLES_UPDATED'));
    assert.ok(actions.includes('ADMIN_USER_DEACTIVATED'));
  });
});
