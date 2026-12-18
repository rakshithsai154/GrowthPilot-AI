import { ZodError } from 'zod';
import { AppError } from '../utils/response.js';
import { env } from '../config/env.js';

/**
 * Centralized Express error handler returning the canonical JSON error envelope.
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details || []
      }
    });
  }

  if (err instanceof ZodError) {
    const details = err.errors.map((issue) => ({
      field: issue.path.join('.') || 'body',
      issue: issue.message
    }));
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details
      }
    });
  }

  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'MALFORMED_PAYLOAD',
        message: 'Invalid JSON request body',
        details: []
      }
    });
  }

  if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: 'A resource with the same unique identifier already exists',
        details: []
      }
    });
  }

  if (err?.code?.startsWith('SQLITE_')) {
    if (env.NODE_ENV !== 'test') {
      console.error('SQLite error:', err);
    }
    return res.status(500).json({
      success: false,
      error: {
        code: 'DATABASE_ERROR',
        message: 'A database error occurred while processing the request',
        details: []
      }
    });
  }

  if (env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred',
      details: []
    }
  });
}
