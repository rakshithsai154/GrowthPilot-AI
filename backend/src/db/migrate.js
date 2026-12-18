import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from '../config/db.js';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

/**
 * Safely runs idempotent DDL migrations without removing existing data.
 * @param {import('better-sqlite3').Database} [targetDb]
 */
export function runMigrations(targetDb) {
  const db = targetDb || getDb();
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  // Ensure poster storage directory exists
  fs.mkdirSync(env.POSTER_STORAGE_DIR_RESOLVED, { recursive: true });

  return db;
}

// Allow running directly via `npm run db:migrate`
const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  try {
    runMigrations();
    console.log(`SQLite migrations applied successfully at ${env.SQLITE_DB_PATH_RESOLVED}`);
    closeDb();
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    closeDb();
    process.exit(1);
  }
}
