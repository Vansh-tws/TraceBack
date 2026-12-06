import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { DEFAULT_CAMPUS_LOCATIONS } from '../src/constants/items.js';
import { PERMISSIONS, ROLE_DEFINITIONS, ROLES } from '../src/constants/rbac.js';

const prisma = new PrismaClient();

/**
 * Seeds canonical roles, permissions, and role-permission mappings.
 * If SEED_ADMIN_EMAIL & SEED_ADMIN_PASSWORD are provided (or --demo is passed in non-production),
 * also seeds an initial Super Admin account for development verification.
 */
async function main() {
  for (const code of Object.values(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, description: `Permission ${code}` },
    });
  }

  const allPermissions = await prisma.permission.findMany();
  const permissionByCode = new Map(allPermissions.map((p) => [p.code, p]));

  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: {
        name: roleDef.name,
        description: roleDef.description,
      },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        description: roleDef.description,
      },
    });

    for (const permCode of roleDef.permissions) {
      const permission = permissionByCode.get(permCode);
      if (!permission) continue;

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: permission.id,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId: permission.id,
        },
      });
    }
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (adminEmail && adminPassword) {
    const superAdminRole = await prisma.role.findUniqueOrThrow({
      where: { code: ROLES.SUPER_ADMIN },
    });
    const passwordHash = await bcrypt.hash(adminPassword, 12);

    const adminUser = await prisma.user.upsert({
      where: { email: adminEmail.toLowerCase().trim() },
      update: { isActive: true },
      create: {
        email: adminEmail.toLowerCase().trim(),
        fullName: process.env.SEED_ADMIN_NAME || 'TraceBack Super Admin',
        passwordHash,
        department: 'Central Administration',
        isActive: true,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: adminUser.id,
          roleId: superAdminRole.id,
        },
      },
      update: {},
      create: {
        userId: adminUser.id,
        roleId: superAdminRole.id,
      },
    });

    console.log(`Seeded Super Admin account: ${adminUser.email}`);
  }

  for (const loc of DEFAULT_CAMPUS_LOCATIONS) {
    await prisma.campusLocation.upsert({
      where: { code: loc.code },
      update: {
        name: loc.name,
        building: loc.building,
        zoneType: loc.zoneType,
        proximityGroup: loc.proximityGroup,
        aliases: loc.aliases,
      },
      create: loc,
    });
  }

  console.log('RBAC roles, permissions, and campus locations seeded successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
