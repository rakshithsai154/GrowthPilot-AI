import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from '../../config/db.js';
import { runMigrations } from '../migrate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SEED_PATH = path.join(__dirname, 'influencers.seed.json');

/**
 * Idempotently seeds the curated sample influencer dataset.
 * @param {import('better-sqlite3').Database} [targetDb]
 */
export function seedInfluencers(targetDb) {
  const db = targetDb || getDb();
  const raw = fs.readFileSync(SEED_PATH, 'utf8');
  const influencers = JSON.parse(raw);

  const stmt = db.prepare(
    `INSERT INTO influencers (
      name, handle, platform, niche, location, followers_count, avg_views,
      engagement_rate, audience_age_group, audience_gender_split,
      estimated_min_rate, estimated_max_rate, currency,
      past_brand_categories_json, contact_info, bio_summary, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(handle) DO NOTHING`
  );

  let inserted = 0;
  db.transaction(() => {
    for (const inf of influencers) {
      const info = stmt.run(
        inf.name,
        inf.handle,
        inf.platform,
        inf.niche,
        inf.location,
        inf.followersCount,
        inf.avgViews || 0,
        inf.engagementRate,
        inf.audienceAgeGroup || null,
        inf.audienceGenderSplit || null,
        inf.estimatedMinRate,
        inf.estimatedMaxRate,
        inf.currency || 'USD',
        JSON.stringify(inf.pastBrandCategories || []),
        inf.contactInfo || null,
        inf.bioSummary || null
      );
      if (info.changes > 0) inserted += 1;
    }
  })();

  return { totalSeedRecords: influencers.length, inserted };
}

/**
 * Ensures sample influencers exist when the table is empty (called safely on startup/tests).
 */
export function ensureInfluencersSeeded(targetDb) {
  const db = targetDb || getDb();
  const row = db.prepare('SELECT COUNT(*) AS count FROM influencers').get();
  if (!row || row.count === 0) {
    return seedInfluencers(db);
  }
  return { totalSeedRecords: row.count, inserted: 0 };
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  try {
    const db = runMigrations();
    const res = seedInfluencers(db);
    console.log(`Influencer seed complete: ${res.inserted} inserted (${res.totalSeedRecords} total in seed).`);
    closeDb();
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error);
    closeDb();
    process.exit(1);
  }
}
