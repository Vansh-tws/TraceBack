import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { ROLES } from '../src/constants/rbac.js';

const prefix = `m5-${crypto.randomUUID().slice(0, 8)}`;
const password = 'StrongPassword123!';

let studentA;
let studentB;
let guardUser;
let staffUser;
let tokenA;
let tokenB;
let tokenGuard;
let tokenStaff;
let locationId;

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

describe('Milestone 5: Claims, Verification Q&A, Multi-Claim Hold, Cases, Custody & Handovers', () => {
  before(async () => {
    studentA = await createUser(`${prefix}-a@rbunagpur.in`, 'Claimant A', ROLES.STUDENT);
    studentB = await createUser(`${prefix}-b@rbunagpur.in`, 'Claimant B', ROLES.STUDENT);
    guardUser = await createUser(`${prefix}-g@rbunagpur.in`, 'Guard M5', ROLES.SECURITY_GUARD);
    staffUser = await createUser(`${prefix}-s@rbunagpur.in`, 'Staff M5', ROLES.DEPARTMENT_STAFF);

    tokenA = await loginToken(studentA.email);
    tokenB = await loginToken(studentB.email);
    tokenGuard = await loginToken(guardUser.email);
    tokenStaff = await loginToken(staffUser.email);

    const loc = await prisma.campusLocation.findUnique({ where: { code: 'LIB-MAIN' } });
    locationId = loc?.id || null;
  });

  after(async () => {
    const userIds = [
      studentA?.id,
      studentB?.id,
      guardUser?.id,
      staffUser?.id,
    ].filter(Boolean);

    if (userIds.length > 0) {
      await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.lostItem.deleteMany({ where: { reporterId: { in: userIds } } });
      await prisma.foundItem.deleteMany({ where: { finderId: { in: userIds } } });
      await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  });

  it('enforces multi-claim hold, private verification hints, custody timeline, and PIN-verified handover', async () => {
    const now = new Date().toISOString();

    const foundRes = await request(app)
      .post('/api/v1/found-items')
      .set('Authorization', `Bearer ${tokenGuard}`)
      .send({
        itemName: 'Navy Lenovo ThinkPad Backpack',
        category: 'WALLETS_BAGS',
        colour: 'Navy',
        visibleCharacteristics: 'Green frog keychain inside front pocket',
        locationId,
        discoveredAt: now,
        dropoffDesk: 'Central Lost & Found Office (Admin Block)',
      });
    assert.equal(foundRes.status, 201);
    const foundId = foundRes.body.item.id;

    // Staff acknowledges receipt
    const ackRes = await request(app)
      .post(`/api/v1/found-items/${foundId}/acknowledge`)
      .set('Authorization', `Bearer ${tokenStaff}`)
      .send({ storageLocation: 'Shelf C-01' });
    assert.equal(ackRes.status, 200);

    // Student A and Student B both lose matching backpacks -> auto-matched
    const lostARes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        itemName: 'Navy Lenovo Backpack',
        category: 'WALLETS_BAGS',
        colour: 'Blue',
        locationId,
        approximateLostAt: now,
      });
    assert.equal(lostARes.status, 201);

    const lostBRes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        itemName: 'Navy Lenovo Backpack',
        category: 'WALLETS_BAGS',
        colour: 'Navy',
        locationId,
        approximateLostAt: now,
      });
    assert.equal(lostBRes.status, 201);

    const matchesA = await request(app)
      .get('/api/v1/matches')
      .set('Authorization', `Bearer ${tokenA}`);
    const matchA = matchesA.body.matches.find(
      (m) => m.foundLead?.referenceCode === foundRes.body.item.referenceCode
    );
    assert.ok(matchA);

    const matchesB = await request(app)
      .get('/api/v1/matches')
      .set('Authorization', `Bearer ${tokenB}`);
    const matchB = matchesB.body.matches.find(
      (m) => m.foundLead?.referenceCode === foundRes.body.item.referenceCode
    );
    assert.ok(matchB);

    // Student A submits claim
    const claimARes = await request(app)
      .post('/api/v1/claims')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        matchId: matchA.id,
        claimantStatement: 'My Lenovo backpack left near the library.',
      });
    assert.equal(claimARes.status, 201);
    const claimAId = claimARes.body.claim.id;

    // Duplicate active claim by Student A must be rejected
    const dupClaimRes = await request(app)
      .post('/api/v1/claims')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        matchId: matchA.id,
        claimantStatement: 'Trying to double-submit claim.',
      });
    assert.equal(dupClaimRes.status, 409);

    // Student B submits competing claim -> triggers MULTI_CLAIM_HOLD
    const claimBRes = await request(app)
      .post('/api/v1/claims')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        matchId: matchB.id,
        claimantStatement: 'Think this might be my navy backpack.',
      });
    assert.equal(claimBRes.status, 201);
    assert.equal(claimBRes.body.claim.isMultiClaimFlagged, true);
    assert.equal(claimBRes.body.claim.caseStatus, 'MULTI_CLAIM_HOLD');
    const claimBId = claimBRes.body.claim.id;

    // Staff cannot approve Claim A while Claim B is still active (Workflow C hold)
    const blockedApprove = await request(app)
      .patch(`/api/v1/claims/${claimAId}/decision`)
      .set('Authorization', `Bearer ${tokenStaff}`)
      .send({ status: 'APPROVED' });
    assert.equal(blockedApprove.status, 409);

    // Staff asks private verification question with expectedHint
    const askRes = await request(app)
      .post(`/api/v1/claims/${claimAId}/questions`)
      .set('Authorization', `Bearer ${tokenStaff}`)
      .send({
        question: 'What small item is clipped inside the front pocket?',
        expectedHint: 'Green frog keychain',
      });
    assert.equal(askRes.status, 201);
    const questionId = askRes.body.claim.verificationQuestions[0].id;

    // Claimant A sees question but NEVER expectedHint
    const claimantView = await request(app)
      .get(`/api/v1/claims/${claimAId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(claimantView.status, 200);
    assert.equal(claimantView.body.claim.verificationQuestions[0].expectedHint, undefined);

    // Student B cannot view or answer Student A's claim
    const crossClaim = await request(app)
      .get(`/api/v1/claims/${claimAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(crossClaim.status, 403);

    const crossAnswer = await request(app)
      .post(`/api/v1/claims/${claimAId}/responses`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ questionId, answer: 'Guessing' });
    assert.equal(crossAnswer.status, 403);

    // Claimant A answers accurately
    const answerRes = await request(app)
      .post(`/api/v1/claims/${claimAId}/responses`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ questionId, answer: 'A green frog keychain' });
    assert.equal(answerRes.status, 201);
    assert.equal(answerRes.body.claim.status, 'VERIFICATION_SUBMITTED');

    // Staff rejects Claim B with documented reason
    const rejectBRes = await request(app)
      .patch(`/api/v1/claims/${claimBId}/decision`)
      .set('Authorization', `Bearer ${tokenStaff}`)
      .send({
        status: 'REJECTED',
        rejectionReason: 'Claimant did not provide matching contents.',
      });
    assert.equal(rejectBRes.status, 200);
    assert.equal(rejectBRes.body.claim.status, 'REJECTED');

    // Staff approves Claim A -> issues 6-digit Handover PIN
    const approveARes = await request(app)
      .patch(`/api/v1/claims/${claimAId}/decision`)
      .set('Authorization', `Bearer ${tokenStaff}`)
      .send({
        status: 'APPROVED',
        decisionNotes: 'Verified green frog keychain inside front pocket.',
      });
    assert.equal(approveARes.status, 200);
    assert.equal(approveARes.body.claim.status, 'APPROVED');
    assert.match(approveARes.body.handoverPin, /^\d{6}$/);
    const handoverPin = approveARes.body.handoverPin;
    const caseId = approveARes.body.claim.recoveryCase.id;

    // Staff records custody transfer
    const transferRes = await request(app)
      .post(`/api/v1/custody/${foundId}/transfer`)
      .set('Authorization', `Bearer ${tokenStaff}`)
      .send({
        storageLocation: 'Pickup Counter Bin 2',
        notes: 'Moved to front counter for scheduled owner pickup',
      });
    assert.equal(transferRes.status, 201);

    // Wrong handover PIN is rejected
    const badPinRes = await request(app)
      .post(`/api/v1/handovers/${caseId}/complete`)
      .set('Authorization', `Bearer ${tokenStaff}`)
      .send({
        handoverPin: '000000',
        idDocumentVerified: true,
        idDocumentType: 'University Student ID',
        idLast4: '**4821',
      });
    assert.equal(badPinRes.status, 403);

    // Valid handover PIN + ID verification closes case and updates Lost/Found/Custody
    const handoverRes = await request(app)
      .post(`/api/v1/handovers/${caseId}/complete`)
      .set('Authorization', `Bearer ${tokenStaff}`)
      .send({
        handoverPin,
        idDocumentVerified: true,
        idDocumentType: 'University Student ID',
        idLast4: '**4821',
        handoverNotes: 'Returned in person at Central Office',
      });
    assert.equal(handoverRes.status, 200);
    assert.equal(handoverRes.body.case.status, 'CLOSED_RETURNED');
    assert.equal(handoverRes.body.case.foundItem.status, 'RETURNED');
    const custodyActions = handoverRes.body.case.custodyRecords.map((r) => r.action);
    assert.ok(custodyActions.includes('REGISTERED'));
    assert.ok(custodyActions.includes('DEPT_ACKNOWLEDGED'));
    assert.ok(custodyActions.includes('HANDOVER_AUTHORIZED'));
    assert.ok(custodyActions.includes('STORAGE_TRANSFERRED'));
    assert.ok(custodyActions.includes('RETURNED'));
  });
});
