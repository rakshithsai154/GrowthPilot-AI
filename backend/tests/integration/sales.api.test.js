import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';

describe('Sales Management & Analytics APIs', () => {
  let app;
  let token;
  let otherToken;
  let businessId;

  beforeEach(async () => {
    setupTestDb();
    app = createApp();

    const u1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'sales1@cafe.com',
      password: 'Password123!'
    });
    token = u1.body.data.token;

    const u2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Owner Two',
      email: 'sales2@cafe.com',
      password: 'Password123!'
    });
    otherToken = u2.body.data.token;

    const biz = await request(app)
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Brew & Bloom', category: 'Food & Beverage' });
    businessId = biz.body.data.id;
  });

  afterEach(() => {
    teardownTestDb();
  });

  it('supports full CRUD, filtering, CSV/JSON bulk import, and analytics', async () => {
    // 1. Create single sale (auto-computes revenue = 42 * 5.5 = 231)
    const createRes = await request(app)
      .post(`/api/v1/businesses/${businessId}/sales`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        saleDate: '2026-12-17',
        productName: 'Iced Matcha Latte',
        category: 'Beverages',
        channel: 'in_store',
        quantity: 42,
        ordersCount: 35,
        unitPrice: 5.5,
        notes: 'Afternoon rush'
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.revenue).toBe(231);
    const saleId = createRes.body.data.id;

    // 2. Bulk CSV import
    const csvImport = await request(app)
      .post(`/api/v1/businesses/${businessId}/sales/import`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        format: 'csv',
        csvText:
          'saleDate,productName,category,channel,quantity,ordersCount,unitPrice\n' +
          '2026-12-15,Sourdough Croissant,Bakery,in_store,60,48,4.8\n' +
          '2026-12-16,Holiday Pastry Gift Box,Gift Boxes,whatsapp_manual,12,10,45.0'
      });
    expect(csvImport.status).toBe(201);
    expect(csvImport.body.data.importedCount).toBe(2);
    expect(csvImport.body.data.totalImportedRevenue).toBe(828);

    // 3. List with channel filter
    const listFiltered = await request(app)
      .get(`/api/v1/businesses/${businessId}/sales?channel=whatsapp_manual`)
      .set('Authorization', `Bearer ${token}`);
    expect(listFiltered.status).toBe(200);
    expect(listFiltered.body.data.items).toHaveLength(1);
    expect(listFiltered.body.data.items[0].productName).toBe('Holiday Pastry Gift Box');

    // 4. Update sale
    const updateRes = await request(app)
      .put(`/api/v1/businesses/${businessId}/sales/${saleId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 45, ordersCount: 38 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.revenue).toBe(247.5);

    // 5. Analytics endpoint
    const analyticsRes = await request(app)
      .get(
        `/api/v1/businesses/${businessId}/sales/analytics?startDate=2026-12-15&endDate=2026-12-17&granularity=daily`
      )
      .set('Authorization', `Bearer ${token}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.summary.totalRevenue).toBe(1075.5);
    expect(analyticsRes.body.data.summary.totalOrders).toBe(96);
    expect(analyticsRes.body.data.trend).toHaveLength(3);
    expect(analyticsRes.body.data.channelBreakdown).toHaveLength(2);
    expect(analyticsRes.body.data.weekdayPerformance.strongestDay).toBeTruthy();

    // 6. Delete sale & verify 404 after deletion
    const delRes = await request(app)
      .delete(`/api/v1/businesses/${businessId}/sales/${saleId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);

    const missingUpdate = await request(app)
      .put(`/api/v1/businesses/${businessId}/sales/${saleId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ quantity: 1 });
    expect(missingUpdate.status).toBe(404);
    expect(missingUpdate.body.error.code).toBe('SALE_NOT_FOUND');
  });

  it('enforces date range validation, atomic CSV rollback, and business ownership', async () => {
    const badRange = await request(app)
      .get(
        `/api/v1/businesses/${businessId}/sales/analytics?startDate=2026-12-20&endDate=2026-12-10`
      )
      .set('Authorization', `Bearer ${token}`);
    expect(badRange.status).toBe(400);
    expect(badRange.body.error.code).toBe('INVALID_DATE_RANGE');

    const badImport = await request(app)
      .post(`/api/v1/businesses/${businessId}/sales/import`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        format: 'csv',
        csvText:
          'saleDate,productName,quantity,unitPrice\n' +
          '2026-12-15,Valid Item,5,10\n' +
          '2026-12-16,,5,10'
      });
    expect(badImport.status).toBe(422);
    expect(badImport.body.error.code).toBe('CSV_PARSE_ERROR');

    // Confirm atomic rollback left 0 rows
    const listAfterBad = await request(app)
      .get(`/api/v1/businesses/${businessId}/sales`)
      .set('Authorization', `Bearer ${token}`);
    expect(listAfterBad.body.data.items).toHaveLength(0);

    // Other user blocked
    const forbidden = await request(app)
      .get(`/api/v1/businesses/${businessId}/sales`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN_BUSINESS_ACCESS');
  });
});
