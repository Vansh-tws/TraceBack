import { ApiError } from '../utils/ApiError.js';

/**
 * Fallback middleware for unmatched API routes.
 */
export function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}
