import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env.js';

/**
 * Centralized Express error handler.
 */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: err.flatten().fieldErrors,
    });
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return res.status(400).json({
      success: false,
      message: 'Invalid query or input parameter',
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        success: false,
        message: 'A conflicting record already exists',
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Requested record was not found',
      });
    }
    if (err.code === 'P2023') {
      return res.status(400).json({
        success: false,
        message: 'Invalid identifier format',
      });
    }
  }

  const statusCode = err.statusCode || 500;
  const payload = {
    success: false,
    message:
      statusCode === 500 && env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message || 'Internal server error',
  };

  if (err.details !== undefined) {
    payload.details = err.details;
  }

  if (env.NODE_ENV === 'development' && statusCode === 500) {
    payload.stack = err.stack;
  }

  return res.status(statusCode).json(payload);
}
