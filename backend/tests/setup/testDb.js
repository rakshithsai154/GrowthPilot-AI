import Database from 'better-sqlite3';
import { setDb, closeDb } from '../../src/config/db.js';
import { runMigrations } from '../../src/db/migrate.js';
import { ensureInfluencersSeeded } from '../../src/db/seeds/seedRunner.js';

/**
 * Initializes an isolated in-memory SQLite database for automated tests.
 */
export function setupTestDb() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  setDb(db);
  runMigrations(db);
  ensureInfluencersSeeded(db);
  return db;
}

export function teardownTestDb() {
  closeDb();
}
