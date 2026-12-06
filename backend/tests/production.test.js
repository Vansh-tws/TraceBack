import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { ROLES } from '../src/constants/rbac.js';

const prefix = `m6-${crypto.randomUUID().slice(0, 8)}`;
const password = 'StrongPassword123!';

let studentUser;
let guardUser;
let staffUser;
let studentToken;
let guardToken;
let staffToken;

async function createUser(email, fullName, roleCode) {
  const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.user.create({
    data: {
      email,
      fullName,
      passwordHash,
      isActive: true,
      userRoles: { create: { roleId: role.id } },
    },
  });
}

async function loginToken(email) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  assert.equal(res.status, 200);
  return res.body.accessToken;
}

describe('Milestone 6: Production Readiness, Analytics Scoping & API Docs', () => {
  before(async () => {
    studentUser = await createUser(`${prefix}-stu@rbunagpur.in`, 'Student M6', ROLES.STUDENT);
    guardUser = await createUser(`${prefix}-grd@rbunagpur.in`, 'Guard M6', ROLES.SECURITY_GUARD);
    staffUser = await createUser(`${prefix}-stf@rbunagpur.in`, 'Staff M6', ROLES.DEPARTMENT_STAFF);

    studentToken = await loginToken(studentUser.email);
    guardToken = await loginToken(guardUser.email);
    staffToken = await loginToken(staffUser.email);
  });

  after(async () => {
    const ids = [studentUser?.id, guardUser?.id, staffUser?.id].filter(Boolean);
    if (ids.length > 0) {
      await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.$disconnect();
  });

  it('serves OpenAPI JSON and Swagger UI with security headers and no X-Powered-By', async () => {
    const specRes = await request(app).get('/api/v1/openapi.json');
    assert.equal(specRes.status, 200);
    assert.equal(specRes.body.openapi, '3.0.3');
    assert.ok(specRes.body.paths['/analytics/dashboard']);
    assert.equal(specRes.headers['x-powered-by'], undefined);
    assert.equal(specRes.headers['x-content-type-options'], 'nosniff');

    const docsRes = await request(app).get('/api/v1/docs/');
    assert.equal(docsRes.status, 200);
  });

  it('returns 400 instead of 500 on invalid enum query parameters', async () => {
    const res = await request(app)
      .get('/api/v1/found-items/inventory?status=NON_EXISTENT_ENUM')
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('strictly scopes analytics payloads by role', async () => {
    const stuRes = await request(app)
      .get('/api/v1/analytics/dashboard')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(stuRes.status, 200);
    assert.equal(stuRes.body.analytics.scope, 'REPORTER');
    assert.equal(stuRes.body.analytics.adminOverview, undefined);
    assert.equal(stuRes.body.analytics.summary.totalFound, undefined);

    const grdRes = await request(app)
      .get('/api/v1/analytics/dashboard')
      .set('Authorization', `Bearer ${guardToken}`);
    assert.equal(grdRes.status, 200);
    assert.equal(grdRes.body.analytics.scope, 'SECURITY_GUARD');
    assert.equal(grdRes.body.analytics.adminOverview, undefined);

    const stfRes = await request(app)
      .get('/api/v1/analytics/dashboard')
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(stfRes.status, 200);
    assert.equal(stfRes.body.analytics.scope, 'DEPARTMENT_STAFF');
    assert.ok('totalFound' in stfRes.body.analytics.summary);
    assert.ok(Array.isArray(stfRes.body.analytics.categoryBreakdown));
  });
});
