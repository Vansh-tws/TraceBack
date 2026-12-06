import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { ROLES } from '../src/constants/rbac.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run demo account seed in production.');
  process.exit(1);
}

const prisma = new PrismaClient();

const OLD_DEMO_EMAILS = [
  'admin@traceback.edu',
  'staff@traceback.edu',
  'guard@traceback.edu',
  'student@traceback.edu',
];

const DEMO_USERS = [
  {
    email: 'admin@rbunagpur.in',
    password: 'TraceBackAdmin123!',
    fullName: 'Dr. Kavita Rao (Super Admin)',
    department: 'Central Administration',
    campusId: 'ADM-001',
    role: ROLES.SUPER_ADMIN,
  },
  {
    email: 'staff.mehta@rbunagpur.in',
    password: 'TraceBackStaff123!',
    fullName: 'Rohan Mehta (Dept Staff)',
    department: 'Lost & Found Office',
    campusId: 'STF-104',
    role: ROLES.DEPARTMENT_STAFF,
  },
  {
    email: 'security.singh@rbunagpur.in',
    password: 'TraceBackGuard123!',
    fullName: 'Vikram Singh (Security)',
    department: 'Campus Security',
    campusId: 'SEC-019',
    role: ROLES.SECURITY_GUARD,
  },
  {
    email: '24vermaa@rbunagpur.in',
    password: 'TraceBackStudent123!',
    fullName: 'Ananya Verma (Student)',
    department: 'Computer Science',
    campusId: 'STU-2024-042',
    role: ROLES.STUDENT,
  },
];

async function main() {
  await prisma.user.deleteMany({
    where: { email: { in: OLD_DEMO_EMAILS } },
  });

  for (const demo of DEMO_USERS) {
    const role = await prisma.role.findUnique({ where: { code: demo.role } });
    if (!role) {
      throw new Error(`Role ${demo.role} not found. Run npm run prisma:seed first.`);
    }

    const passwordHash = await bcrypt.hash(demo.password, 10);
    const user = await prisma.user.upsert({
      where: { email: demo.email },
      update: {
        fullName: demo.fullName,
        department: demo.department,
        campusId: demo.campusId,
        passwordHash,
        isActive: true,
      },
      create: {
        email: demo.email,
        fullName: demo.fullName,
        department: demo.department,
        campusId: demo.campusId,
        passwordHash,
        isActive: true,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: user.id,
          roleId: role.id,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: role.id,
      },
    });

    console.log(`Ready: ${demo.role} -> ${demo.email}`);
  }
}

main()
  .catch((err) => {
    console.error('Demo seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
