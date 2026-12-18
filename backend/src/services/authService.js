import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/response.js';

function formatUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at
  };
}

function issueToken(userRow) {
  const payload = {
    sub: userRow.id,
    email: userRow.email,
    tokenVersion: userRow.token_version
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN
  });
}

export async function registerUser({ name, email, password }) {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists', [
      { field: 'email', issue: 'Email is already registered' }
    ]);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();

  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, token_version, created_at, updated_at)
       VALUES (?, ?, ?, 0, ?, ?)`
    )
    .run(trimmedName, normalizedEmail, passwordHash, now, now);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  const token = issueToken(user);

  return {
    user: formatUser(user),
    token,
    tokenType: 'Bearer',
    expiresIn: env.JWT_EXPIRES_IN
  };
}

export async function loginUser({ email, password }) {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password', []);
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password', []);
  }

  const token = issueToken(user);

  return {
    user: formatUser(user),
    token,
    tokenType: 'Bearer',
    expiresIn: env.JWT_EXPIRES_IN
  };
}

export function getCurrentUserProfile(userId) {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing, invalid, or expired');
  }

  const countRow = db
    .prepare('SELECT COUNT(*) AS count FROM businesses WHERE user_id = ?')
    .get(userId);

  return {
    user: formatUser(user),
    businessCount: countRow ? countRow.count : 0
  };
}

export function logoutUser(userId) {
  const db = getDb();
  const now = new Date().toISOString();

  db.prepare('UPDATE users SET token_version = token_version + 1, updated_at = ? WHERE id = ?').run(
    now,
    userId
  );

  return {
    loggedOut: true,
    message: 'Session invalidated successfully'
  };
}
