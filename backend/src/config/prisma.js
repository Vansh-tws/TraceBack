import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis;

/**
 * Shared PrismaClient singleton with extended transaction timeouts for cloud PostgreSQL (Neon).
 */
export const prisma =
  globalForPrisma.__traceBackPrisma ||
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    transactionOptions: {
      maxWait: 10000,
      timeout: 25000,
    },
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.__traceBackPrisma = prisma;
}
