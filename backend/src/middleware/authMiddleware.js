import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getDb } from '../config/db.js';
import { AppError } from '../utils/response.js';

/**
 * Verifies the Bearer JWT and checks server-side token_version so /auth/logout revokes old tokens.
 */
export function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(
      new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing, invalid, or expired', [])
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(
      new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing, invalid, or expired', [])
    );
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    const userId = Number(decoded.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      return next(
        new AppError(
          401,
          'UNAUTHORIZED',
          'Authentication token is missing, invalid, or expired',
          []
        )
      );
    }

    const db = getDb();
    const user = db.prepare('SELECT id, name, email, token_version, created_at FROM users WHERE id = ?').get(userId);

    if (!user || user.token_version !== decoded.tokenVersion) {
      return next(
        new AppError(
          401,
          'UNAUTHORIZED',
          'Authentication token is missing, invalid, or expired',
          []
        )
      );
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      tokenVersion: user.token_version,
      createdAt: user.created_at
    };

    return next();
  } catch (error) {
    const code = error?.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED';
    return next(
      new AppError(401, code, 'Authentication token is missing, invalid, or expired', [])
    );
  }
}
