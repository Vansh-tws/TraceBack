import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { ROLES } from '../src/constants/rbac.js';
import {
  computeTextSimilarity,
  MIN_MATCH_SCORE,
  scoreLostFoundPair,
} from '../src/services/matchingEngine.js';

const prefix = `m4-${crypto.randomUUID().slice(0, 8)}`;
const password = 'StrongPassword123!';

let studentUser;
let otherStudentUser;
let guardUser;
let staffUser;
let studentToken;
let otherStudentToken;
let guardToken;
let staffToken;
let libraryLoc;
let engALoc;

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

describe('Milestone 4: Deterministic Matching Engine & Privacy-Safe Leads', () => {
  before(async () => {
    studentUser = await createUser(`${prefix}-stu@rbunagpur.in`, 'Reporter M4', ROLES.STUDENT);
    otherStudentUser = await createUser(`${prefix}-other@rbunagpur.in`, 'Unrelated M4', ROLES.STUDENT);
    guardUser = await createUser(`${prefix}-guard@rbunagpur.in`, 'Guard M4', ROLES.SECURITY_GUARD);
    staffUser = await createUser(`${prefix}-staff@rbunagpur.in`, 'Staff M4', ROLES.DEPARTMENT_STAFF);

    studentToken = await loginToken(studentUser.email);
    otherStudentToken = await loginToken(otherStudentUser.email);
    guardToken = await loginToken(guardUser.email);
    staffToken = await loginToken(staffUser.email);

    libraryLoc = await prisma.campusLocation.findUnique({ where: { code: 'LIB-MAIN' } });
    engALoc = await prisma.campusLocation.findUnique({ where: { code: 'ENG-A' } });
  });

  after(async () => {
    const userIds = [
      studentUser?.id,
      otherStudentUser?.id,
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

  it('normalizes synonyms and handles fuzzy typos in item titles', () => {
    const synSim = computeTextSimilarity('Apple Airpods Pro Case', 'Wireless Earbuds Case');
    assert.ok(synSim >= 0.4, `Expected synonym similarity >= 0.4, got ${synSim}`);

    const fuzzySim = computeTextSimilarity('Casio Scientific Caluclator', 'Casio Scientific Calculator');
    assert.ok(fuzzySim >= 0.65, `Expected fuzzy similarity >= 0.65, got ${fuzzySim}`);
  });

  it('achieves strong precision and recall on labeled matching evaluation pairs', () => {
    const now = new Date();
    const sameDay = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const tenDaysBefore = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);

    const labeledDataset = [
      {
        expectedMatch: true,
        lost: {
          itemName: 'Silver MacBook Air Charger',
          category: 'ELECTRONICS',
          colour: 'White',
          locationId: 'lib',
          location: { name: 'Central Library', proximityGroup: 'ACADEMIC_CORE' },
          approximateLostAt: now,
        },
        found: {
          itemName: 'Apple Laptop Power Adapter',
          category: 'ELECTRONICS',
          colour: 'Cream',
          locationId: 'eng-a',
          location: { name: 'Engineering Block A', proximityGroup: 'ACADEMIC_CORE' },
          discoveredAt: sameDay,
        },
      },
      {
        expectedMatch: true,
        lost: {
          itemName: 'Blue Milton Water Bottle',
          category: 'BOTTLES_UMBRELLAS',
          colour: 'Navy',
          locationId: 'caf',
          location: { name: 'Main Cafeteria', proximityGroup: 'CENTRAL_PLAZA' },
          approximateLostAt: now,
        },
        found: {
          itemName: 'Milton Thermos Flask',
          category: 'BOTTLES_UMBRELLAS',
          colour: 'Blue',
          locationId: 'caf',
          location: { name: 'Main Cafeteria', proximityGroup: 'CENTRAL_PLAZA' },
          discoveredAt: sameDay,
        },
      },
      {
        expectedMatch: true,
        lost: {
          itemName: 'Student Smart ID Card',
          category: 'ID_CARDS_DOCUMENTS',
          maskedIdentifier: '**4821',
          locationId: 'lib',
          location: { name: 'Central Library', proximityGroup: 'ACADEMIC_CORE' },
          approximateLostAt: now,
        },
        found: {
          itemName: 'University Badge',
          category: 'ID_CARDS_DOCUMENTS',
          maskedIdentifier: '**4821',
          locationId: 'lib',
          location: { name: 'Central Library', proximityGroup: 'ACADEMIC_CORE' },
          discoveredAt: sameDay,
        },
      },
      {
        expectedMatch: false,
        lost: {
          itemName: 'Red Hoodie Jacket',
          category: 'CLOTHING',
          colour: 'Red',
          locationId: 'spt',
          location: { name: 'Sports Complex', proximityGroup: 'SPORTS_ZONE' },
          approximateLostAt: now,
        },
        found: {
          itemName: 'Black Leather Wallet',
          category: 'WALLETS_BAGS',
          colour: 'Black',
          locationId: 'lib',
          location: { name: 'Central Library', proximityGroup: 'ACADEMIC_CORE' },
          discoveredAt: sameDay,
        },
      },
      {
        expectedMatch: false,
        lost: {
          itemName: 'Gold Wristwatch',
          category: 'ACCESSORIES_WATCHES',
          colour: 'Gold',
          maskedIdentifier: '**1111',
          locationId: 'lib',
          location: { name: 'Central Library', proximityGroup: 'ACADEMIC_CORE' },
          approximateLostAt: now,
        },
        found: {
          itemName: 'Silver Casio Watch',
          category: 'ACCESSORIES_WATCHES',
          colour: 'Silver',
          maskedIdentifier: '**9999',
          locationId: 'hst',
          location: { name: 'South Hostels', proximityGroup: 'SOUTH_RESIDENCE' },
          discoveredAt: tenDaysBefore,
        },
      },
    ];

    let tp = 0;
    let fp = 0;
    let fn = 0;

    for (const pair of labeledDataset) {
      const res = scoreLostFoundPair(pair.lost, pair.found);
      const predicted = res.score >= MIN_MATCH_SCORE;
      if (predicted && pair.expectedMatch) tp += 1;
      else if (predicted && !pair.expectedMatch) fp += 1;
      else if (!predicted && pair.expectedMatch) fn += 1;
    }

    const precision = tp / (tp + fp || 1);
    const recall = tp / (tp + fn || 1);
    const f1 = (2 * precision * recall) / (precision + recall || 1);

    assert.equal(precision, 1);
    assert.equal(recall, 1);
    assert.equal(f1, 1);
  });

  it('auto-matches reports, enforces blind privacy for reporters, notifies safely, and lets staff review', async () => {
    const lostAt = new Date().toISOString();

    const lostRes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        itemName: 'Black RayBan Spectacles',
        category: 'ACCESSORIES_WATCHES',
        colour: 'Black',
        distinctiveFeatures: 'Small scratch on left temple',
        locationId: libraryLoc?.id,
        approximateLostAt: lostAt,
      });
    assert.equal(lostRes.status, 201);

    const foundRes = await request(app)
      .post('/api/v1/found-items')
      .set('Authorization', `Bearer ${guardToken}`)
      .send({
        itemName: 'RayBan Eyeglasses in Case',
        category: 'ACCESSORIES_WATCHES',
        colour: 'Charcoal',
        visibleCharacteristics: 'Scratch on left temple arm',
        locationId: engALoc?.id,
        discoveredAt: lostAt,
        dropoffDesk: 'Main Security Gate Desk',
      });
    assert.equal(foundRes.status, 201);
    assert.ok(foundRes.body.item.potentialMatchesFound >= 1);

    // Reporter sees a blind privacy-safe lead only
    const studentMatches = await request(app)
      .get('/api/v1/matches')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(studentMatches.status, 200);
    assert.ok(studentMatches.body.matches.length >= 1);

    const lead = studentMatches.body.matches[0];
    assert.equal(lead.viewScope, 'REPORTER_BLIND_LEAD');
    assert.ok(lead.score >= MIN_MATCH_SCORE);
    assert.equal(lead.foundItem, undefined);
    assert.equal(lead.foundLead.storageLocation, undefined);
    assert.equal(lead.foundLead.images, undefined);
    assert.equal(lead.foundLead.visibleCharacteristics, undefined);

    // Unrelated student is blocked from viewing the match record
    const otherRes = await request(app)
      .get(`/api/v1/matches/${lead.id}`)
      .set('Authorization', `Bearer ${otherStudentToken}`);
    assert.equal(otherRes.status, 403);

    // Student received a privacy-safe notification and can mark it read
    const notifRes = await request(app)
      .get('/api/v1/notifications?unreadOnly=true')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.unreadCount >= 1);
    const notif = notifRes.body.items[0];
    assert.equal(notif.type, 'POTENTIAL_MATCH');

    const readRes = await request(app)
      .patch(`/api/v1/notifications/${notif.id}/read`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(readRes.status, 200);
    assert.equal(readRes.body.notification.isRead, true);

    // Staff sees full comparison and can authorize the lead
    const staffMatchRes = await request(app)
      .get(`/api/v1/matches/${lead.id}`)
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(staffMatchRes.status, 200);
    assert.equal(staffMatchRes.body.match.viewScope, 'STAFF');
    assert.ok(staffMatchRes.body.match.foundItem);

    const reviewRes = await request(app)
      .patch(`/api/v1/matches/${lead.id}/review`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        status: 'AUTHORIZED_LEAD',
        reviewNotes: 'High attribute alignment; ready for claimant verification.',
      });
    assert.equal(reviewRes.status, 200, JSON.stringify(reviewRes.body));
    assert.equal(reviewRes.body.match.status, 'AUTHORIZED_LEAD');
  });
});
