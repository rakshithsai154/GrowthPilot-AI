import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setupTestDb, teardownTestDb } from '../setup/testDb.js';
import { parseSalesCsv } from '../../src/utils/csvParser.js';
import * as authService from '../../src/services/authService.js';
import * as businessService from '../../src/services/businessService.js';
import * as salesService from '../../src/services/salesService.js';

describe('csvParser & salesService unit tests', () => {
  let businessId;

  beforeEach(async () => {
    setupTestDb();
    const { user } = await authService.registerUser({
      name: 'Test Owner',
      email: 'unit@sales.com',
      password: 'Password123!'
    });
    const biz = businessService.createBusiness(user.id, {
      name: 'Unit Test Cafe',
      category: 'Food & Beverage'
    });
    businessId = biz.id;
  });

  afterEach(() => {
    teardownTestDb();
  });

  it('parses valid CSV with quoted fields and snake_case/camelCase headers', () => {
    const csv = `sale_date,product_name,category,channel,quantity,orders_count,unit_price,notes
2026-12-12,"Matcha, Iced",Beverages,in_store,10,8,5.50,"Promo, weekend"`;
    const rows = parseSalesCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].productName).toBe('Matcha, Iced');
    expect(rows[0].quantity).toBe(10);
    expect(rows[0].ordersCount).toBe(8);
    expect(rows[0].unitPrice).toBe(5.5);
  });

  it('throws 422 CSV_PARSE_ERROR when required CSV columns are missing', () => {
    const csv = `saleDate,category,quantity\n2026-12-12,Bakery,5`;
    expect(() => parseSalesCsv(csv)).toThrow(/missing required column/i);
  });

  it('computes deterministic totals, AOV, growth %, and weekday performance', () => {
    // Previous period: Dec 1 - Dec 7 ($100)
    salesService.createSale(businessId, {
      saleDate: '2026-12-02',
      productName: 'Cold Brew',
      category: 'Beverages',
      channel: 'in_store',
      quantity: 20,
      ordersCount: 10,
      unitPrice: 5.0
    });

    // Current period: Dec 8 - Dec 14 ($150 -> +50% growth)
    salesService.createSale(businessId, {
      saleDate: '2026-12-08', // Tuesday
      productName: 'Cold Brew',
      category: 'Beverages',
      channel: 'in_store',
      quantity: 10,
      ordersCount: 5,
      unitPrice: 5.0
    });
    salesService.createSale(businessId, {
      saleDate: '2026-12-12', // Saturday
      productName: 'Holiday Box',
      category: 'Gift Boxes',
      channel: 'whatsapp_manual',
      quantity: 2,
      ordersCount: 2,
      unitPrice: 50.0
    });

    const analytics = salesService.getSalesAnalytics(businessId, {
      startDate: '2026-12-08',
      endDate: '2026-12-14',
      granularity: 'daily'
    });

    expect(analytics.summary.totalRevenue).toBe(150);
    expect(analytics.summary.totalOrders).toBe(7);
    expect(analytics.summary.totalUnitsSold).toBe(12);
    expect(analytics.summary.averageOrderValue).toBe(21.43);
    expect(analytics.summary.revenueGrowthPercent).toBe(50);
    expect(analytics.topProducts[0].productName).toBe('Holiday Box');
    expect(analytics.weakProducts[0].productName).toBe('Cold Brew');
    expect(analytics.weekdayPerformance.strongestDay.day).toBe('Saturday');
    expect(analytics.weekdayPerformance.weakestDay.day).toBe('Tuesday');
  });
});
