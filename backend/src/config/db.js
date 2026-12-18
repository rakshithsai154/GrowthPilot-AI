import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { env } from '../config/env.js';

let dbInstance = null;

/**
 * Opens or returns the singleton SQLite database connection with WAL and foreign keys enabled.
 * @param {string} [customPath] Optional path override (useful for isolated tests)
 */
export function getDb(customPath) {
  if (dbInstance && !customPath) {
    return dbInstance;
  }

  const dbPath = customPath || env.SQLITE_DB_PATH_RESOLVED;

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  if (!customPath) {
    dbInstance = db;
  }

  return db;
}

/**
 * Sets the active singleton database instance (used in test setup).
 * @param {import('better-sqlite3').Database} db
 */
export function setDb(db) {
  dbInstance = db;
}

/**
 * Closes the singleton database connection cleanly.
 */
export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
