import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

/**
 * Reports service liveness and PostgreSQL database connectivity.
 */
export async function getHealth(_req, res) {
  let database = 'not_configured';

  if (env.DATABASE_URL) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      database = 'connected';
    } catch {
      database = 'disconnected';
    }
  }

  const isDegraded = database === 'disconnected';
  return res.status(isDegraded ? 503 : 200).json({
    success: !isDegraded,
    service: 'traceback-api',
    environment: env.NODE_ENV,
    database,
    timestamp: new Date().toISOString(),
  });
}
