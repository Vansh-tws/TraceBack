import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { ROLES } from '../src/constants/rbac.js';
import { deleteStoredImage } from '../src/services/storage.service.js';

const prefix = `m3-${crypto.randomUUID().slice(0, 8)}`;
const password = 'StrongPassword123!';

let studentUser;
let guardUser;
let staffUser;
let studentToken;
let guardToken;
let staffToken;
let locationId;
let createdFoundImageId;
const storedImagesToDelete = [];

/**
 * Builds a minimal valid JPEG containing an APP1 EXIF segment (`Exif\0\0FAKE_GPS`)
 * followed by Start-of-Scan + End-of-Image markers.
 */
function buildJpegWithExif() {
  const soi = Buffer.from([0xff, 0xd8]);
  const exifPayload = Buffer.from('Exif\0\0FAKE_GPS_COORDS_SECRET', 'ascii');
  const app1Length = Buffer.alloc(2);
  app1Length.writeUInt16BE(exifPayload.length + 2, 0);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), app1Length, exifPayload]);
  const sosAndEoi = Buffer.from([0xff, 0xda, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9]);
  return Buffer.concat([soi, app1, sosAndEoi]);
}

async function createUserWithRole(email, fullName, roleCode) {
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

async function loginAndGetToken(email) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  assert.equal(res.status, 200);
  return res.body.accessToken;
}

describe('Milestone 3: Lost/Found Reporting, Restricted Inventory & Image Security', () => {
  before(async () => {
    studentUser = await createUserWithRole(`24stu${prefix.slice(-4)}@rbunagpur.in`, 'Student M3', ROLES.STUDENT);
    guardUser = await createUserWithRole(`${prefix}-guard@rbunagpur.in`, 'Guard M3', ROLES.SECURITY_GUARD);
    staffUser = await createUserWithRole(`${prefix}-staff@rbunagpur.in`, 'Staff M3', ROLES.DEPARTMENT_STAFF);

    studentToken = await loginAndGetToken(studentUser.email);
    guardToken = await loginAndGetToken(guardUser.email);
    staffToken = await loginAndGetToken(staffUser.email);

    const loc = await prisma.campusLocation.findFirst({ where: { isActive: true } });
    locationId = loc?.id || null;
  });

  after(async () => {
    for (const img of storedImagesToDelete) {
      await deleteStoredImage(img);
    }

    const userIds = [studentUser?.id, guardUser?.id, staffUser?.id].filter(Boolean);
    if (userIds.length > 0) {
      await prisma.lostItem.deleteMany({ where: { reporterId: { in: userIds } } });
      await prisma.foundItem.deleteMany({ where: { finderId: { in: userIds } } });
      await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  });

  it('allows lost-item reporting without a photo and enforces masked identifiers', async () => {
    const unsafeRes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        itemName: 'University Student ID Card',
        category: 'ID_CARDS_DOCUMENTS',
        maskedIdentifier: '123456789012',
      });
    assert.equal(unsafeRes.status, 400);

    const okRes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        itemName: 'University Student ID Card',
        category: 'ID_CARDS_DOCUMENTS',
        maskedIdentifier: '**9012',
        locationId,
      });

    assert.equal(okRes.status, 201);
    assert.ok(okRes.body.item.referenceCode.startsWith('TB-LST-'));
    assert.equal(okRes.body.item.sensitivityLevel, 'SENSITIVE_ID');

    // Duplicate detection warning unless confirmDuplicate=true
    const dupRes = await request(app)
      .post('/api/v1/lost-items')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        itemName: 'University Student ID Card',
        category: 'ID_CARDS_DOCUMENTS',
      });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.details.code, 'DUPLICATE_REPORT_WARNING');
  });

  it('rejects spoofed non-image uploads via magic-byte validation', async () => {
    const res = await request(app)
      .post('/api/v1/found-items')
      .set('Authorization', `Bearer ${guardToken}`)
      .field('itemName', 'Black Umbrella')
      .field('category', 'BOTTLES_UMBRELLAS')
      .attach('images', Buffer.from('not-really-a-jpeg-file'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      });

    assert.equal(res.status, 400);
  });

  it('strips EXIF metadata on found-item upload, restricts inventory, and enforces signed image access', async () => {
    const jpegWithExif = buildJpegWithExif();

    const createRes = await request(app)
      .post('/api/v1/found-items')
      .set('Authorization', `Bearer ${guardToken}`)
      .field('itemName', 'Silver Casio Watch')
      .field('category', 'ACCESSORIES_WATCHES')
      .field('intakeMode', 'QUICK_SECURITY')
      .field('dropoffDesk', 'Main Security Gate Desk')
      .attach('images', jpegWithExif, {
        filename: 'watch.jpg',
        contentType: 'image/jpeg',
      });

    assert.equal(createRes.status, 201);
    const foundItem = createRes.body.item;
    assert.ok(foundItem.referenceCode.startsWith('TB-FND-'));
    assert.equal(foundItem.status, 'PENDING_DEPT_RECEIPT');
    assert.equal(foundItem.images.length, 1);
    assert.equal(foundItem.images[0].exifStripped, true);
    createdFoundImageId = foundItem.images[0].id;

    const storedImageRecord = await prisma.itemImage.findUniqueOrThrow({
      where: { id: createdFoundImageId },
    });
    storedImagesToDelete.push(storedImageRecord);

    // Student cannot browse restricted inventory, view guard's found item, or access its photo
    const studentInv = await request(app)
      .get('/api/v1/found-items/inventory')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(studentInv.status, 403);

    const studentItem = await request(app)
      .get(`/api/v1/found-items/${foundItem.id}`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(studentItem.status, 403);

    const studentImgAccess = await request(app)
      .get(`/api/v1/images/${createdFoundImageId}/access`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(studentImgAccess.status, 403);

    // Unsigned file stream access must also fail
    const unsignedStream = await request(app).get(
      `/api/v1/images/${createdFoundImageId}/file`
    );
    assert.equal(unsignedStream.status, 401);

    // Department Staff can browse inventory, acknowledge receipt, generate QR tag, and view photo
    const staffInv = await request(app)
      .get('/api/v1/found-items/inventory?search=Casio')
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(staffInv.status, 200);
    assert.ok(staffInv.body.items.some((i) => i.id === foundItem.id));

    const ackRes = await request(app)
      .post(`/api/v1/found-items/${foundItem.id}/acknowledge`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ storageLocation: 'Vault Rack B-04' });
    assert.equal(ackRes.status, 200);
    assert.equal(ackRes.body.item.status, 'IN_CUSTODY');
    assert.equal(ackRes.body.item.storageLocation, 'Vault Rack B-04');

    const tagRes = await request(app)
      .get(`/api/v1/found-items/${foundItem.id}/tag`)
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(tagRes.status, 200);
    assert.ok(tagRes.body.tag.qrDataUrl.startsWith('data:image/png;base64,'));

    const staffImgAccess = await request(app)
      .get(`/api/v1/images/${createdFoundImageId}/access`)
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(staffImgAccess.status, 200);
    assert.ok(staffImgAccess.body.url);

    // Fetch the signed private stream and confirm EXIF/GPS bytes were stripped
    const streamRes = await request(app).get(staffImgAccess.body.url);
    assert.equal(streamRes.status, 200);
    assert.equal(Buffer.from(streamRes.body).includes('FAKE_GPS_COORDS_SECRET'), false);
  });
});
