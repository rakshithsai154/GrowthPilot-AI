import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { getDb } from '../../src/config/db.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';

describe('Auth & Business APIs', () => {
  let app;

  beforeEach(() => {
    setupTestDb();
    app = createApp();
  });

  afterEach(() => {
    teardownTestDb();
  });

  it('registers, hashes password, fetches /auth/me, logs out, and invalidates previous JWT', async () => {
    const registerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Alex Rivera',
      email: 'alex@brewandbloom.com',
      password: 'StrongPassword!2026'
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.success).toBe(true);
    expect(registerRes.body.data.user.email).toBe('alex@brewandbloom.com');
    expect(registerRes.body.data.tokenType).toBe('Bearer');
    expect(registerRes.body.data.token).toBeTruthy();

    // Verify password is stored hashed, never plaintext
    const dbRow = getDb()
      .prepare('SELECT password_hash FROM users WHERE email = ?')
      .get('alex@brewandbloom.com');
    expect(dbRow.password_hash).not.toBe('StrongPassword!2026');
    expect(dbRow.password_hash.startsWith('$2')).toBe(true);

    const token = registerRes.body.data.token;

    // Duplicate email returns 409 EMAIL_ALREADY_EXISTS
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Alex Two',
      email: 'alex@brewandbloom.com',
      password: 'StrongPassword!2026'
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');

    // Protected /auth/me succeeds
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.businessCount).toBe(0);

    // Logout invalidates token via token_version increment
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.loggedOut).toBe(true);

    const afterLogoutRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterLogoutRes.status).toBe(401);
    expect(afterLogoutRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects invalid login credentials and unauthenticated requests', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Sam Owner',
      email: 'sam@shop.com',
      password: 'Password123!'
    });

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'sam@shop.com',
      password: 'WrongPassword!'
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');

    const unauthBusinesses = await request(app).get('/api/v1/businesses');
    expect(unauthBusinesses.status).toBe(401);
    expect(unauthBusinesses.body.error.code).toBe('UNAUTHORIZED');
  });

  it('creates, lists, updates businesses and enforces strict user ownership', async () => {
    const user1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'owner1@cafe.com',
      password: 'Password123!'
    });
    const token1 = user1.body.data.token;

    const user2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner Two',
      email: 'owner2@cafe.com',
      password: 'Password123!'
    });
    const token2 = user2.body.data.token;

    const createRes = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Brew & Bloom Cafe',
        category: 'Food & Beverage',
        location: 'Austin, TX',
        description: 'Specialty coffee bar',
        targetAudience: 'Young professionals',
        brandTone: 'warm, modern',
        currency: 'USD',
        monthlyMarketingBudget: 1200,
        contactEmail: 'hello@brewandbloom.com',
        instagramHandle: '@brewandbloomatx'
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.hindsightBankId).toBe(`gp-business-${createRes.body.data.id}`);
    const bizId = createRes.body.data.id;

    // Owner 1 sees 1 business; Owner 2 sees 0
    const list1 = await request(app)
      .get('/api/v1/businesses')
      .set('Authorization', `Bearer ${token1}`);
    expect(list1.status).toBe(200);
    expect(list1.body.data.businesses).toHaveLength(1);

    const list2 = await request(app)
      .get('/api/v1/businesses')
      .set('Authorization', `Bearer ${token2}`);
    expect(list2.status).toBe(200);
    expect(list2.body.data.businesses).toHaveLength(0);

    // Owner 2 cannot view or update Owner 1's business (403 FORBIDDEN_BUSINESS_ACCESS)
    const forbiddenGet = await request(app)
      .get(`/api/v1/businesses/${bizId}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(forbiddenGet.status).toBe(403);
    expect(forbiddenGet.body.error.code).toBe('FORBIDDEN_BUSINESS_ACCESS');

    const forbiddenPut = await request(app)
      .put(`/api/v1/businesses/${bizId}`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ name: 'Hacked Cafe' });
    expect(forbiddenPut.status).toBe(403);

    // Owner 1 can update business
    const updateRes = await request(app)
      .put(`/api/v1/businesses/${bizId}`)
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Brew & Bloom Cafe & Roastery',
        monthlyMarketingBudget: 1500
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Brew & Bloom Cafe & Roastery');
    expect(updateRes.body.data.monthlyMarketingBudget).toBe(1500);

    // Missing business returns 404 BUSINESS_NOT_FOUND
    const notFoundRes = await request(app)
      .get('/api/v1/businesses/9999')
      .set('Authorization', `Bearer ${token1}`);
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.error.code).toBe('BUSINESS_NOT_FOUND');
  });
});
