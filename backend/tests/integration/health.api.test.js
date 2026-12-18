import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';

describe('GET /api/v1/health', () => {
  beforeEach(() => {
    setupTestDb();
  });

  afterEach(() => {
    teardownTestDb();
  });

  it('returns 200 OK with standard success envelope and database connected status', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.services.database).toBe('connected');
    expect(['reachable', 'unreachable', 'unconfigured']).toContain(res.body.data.services.hindsight);
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
    expect(res.body.meta.timestamp).toBeTruthy();
  });

  it('returns 404 standard error envelope for unknown routes', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/nonexistent');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
