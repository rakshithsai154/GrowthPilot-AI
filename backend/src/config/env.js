import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const BACKEND_ROOT = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(BACKEND_ROOT, '.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  SQLITE_DB_PATH: z.string().default('./data/growthpilot.db'),
  POSTER_STORAGE_DIR: z.string().default('./storage/posters'),
  JWT_SECRET: z.string().min(8).default('growthpilot-test-secret-key'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  LLM_PROVIDER: z.string().default('openai'),
  LLM_BASE_URL: z.string().default('https://api.openai.com/v1'),
  LLM_API_KEY: z.string().optional().default(''),
  LLM_MODEL: z.string().default('gpt-4o-mini'),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  IMAGE_GEN_PROVIDER: z.string().default('fallback'),
  IMAGE_GEN_BASE_URL: z.string().optional().default(''),
  IMAGE_GEN_API_KEY: z.string().optional().default(''),
  IMAGE_GEN_MODEL: z.string().optional().default(''),
  HINDSIGHT_API_URL: z.string().optional().default(''),
  HINDSIGHT_API_KEY: z.string().optional().default(''),
  HINDSIGHT_TIMEOUT_MS: z.coerce.number().int().positive().default(6000)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

if (raw.NODE_ENV === 'production' && (!process.env.JWT_SECRET || raw.JWT_SECRET.length < 16)) {
  console.error('JWT_SECRET must be set to at least 16 characters in production.');
  process.exit(1);
}

function resolveBackendPath(targetPath) {
  if (targetPath === ':memory:') return ':memory:';
  return path.isAbsolute(targetPath) ? targetPath : path.resolve(BACKEND_ROOT, targetPath);
}

export const env = {
  ...raw,
  SQLITE_DB_PATH_RESOLVED: resolveBackendPath(raw.SQLITE_DB_PATH),
  POSTER_STORAGE_DIR_RESOLVED: resolveBackendPath(raw.POSTER_STORAGE_DIR)
};
