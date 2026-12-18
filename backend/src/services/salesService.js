import { z } from 'zod';
import { getDb } from '../config/db.js';
import { AppError } from '../utils/response.js';
import { parseSalesCsv } from '../utils/csvParser.js';

export const ALLOWED_CHANNELS = [
  'in_store',
  'whatsapp_manual',
  'instagram_manual',
  'website',
  'other'
];

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(dateStr) {
  if (!DATE_REGEX.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateStr;
}

const saleRecordSchema = z.object({
  saleDate: z.string().refine(isValidIsoDate, 'Must be a valid YYYY-MM-DD date'),
  productName: z.string().trim().min(1, 'Product name is required').max(200),
  category: z.string().trim().max(100).optional().nullable(),
  channel: z.enum(ALLOWED_CHANNELS).optional().default('in_store'),
  quantity: z.coerce.number().int('Quantity must be an integer').positive('Quantity must be greater than 0'),
  ordersCount: z.coerce.number().int('Orders count must be an integer').positive('Orders count must be greater than 0').optional().default(1),
  unitPrice: z.coerce.number().min(0, 'Unit price must be >= 0'),
  revenue: z.coerce.number().min(0, 'Revenue must be >= 0').optional(),
  notes: z.string().trim().max(1000).optional().nullable()
});

function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function formatSaleRow(row) {
  return {
    id: row.id,
    businessId: row.business_id,
    saleDate: row.sale_date,
    productName: row.product_name,
    category: row.category,
    channel: row.channel,
    quantity: row.quantity,
    ordersCount: row.orders_count,
    unitPrice: row.unit_price,
    revenue: row.total_amount,
    notes: row.notes,
    createdAt: row.created_at
  };
}

export function createSale(businessId, payload) {
  const db = getDb();
  const parsed = saleRecordSchema.parse(payload);
  const revenue =
    parsed.revenue !== undefined ? round2(parsed.revenue) : round2(parsed.quantity * parsed.unitPrice);
  const now = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO sales_records (
        business_id, sale_date, product_name, category, channel,
        quantity, orders_count, unit_price, total_amount, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      businessId,
      parsed.saleDate,
      parsed.productName,
      parsed.category?.trim() || null,
      parsed.channel,
      parsed.quantity,
      parsed.ordersCount,
      round2(parsed.unitPrice),
      revenue,
      parsed.notes?.trim() || null,
      now,
      now
    );

  const created = db.prepare('SELECT * FROM sales_records WHERE id = ?').get(info.lastInsertRowid);
  return formatSaleRow(created);
}

export function importSales(businessId, payload) {
  const db = getDb();
  let rawRows = [];

  if (payload.format === 'csv') {
    rawRows = parseSalesCsv(payload.csvText);
  } else if (payload.format === 'json') {
    if (!Array.isArray(payload.records) || payload.records.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'records must be a non-empty array for JSON import', [
        { field: 'records', issue: 'Expected at least 1 sales record' }
      ]);
    }
    rawRows = payload.records;
  } else {
    throw new AppError(400, 'VALIDATION_ERROR', "format must be 'json' or 'csv'", [
      { field: 'format', issue: "Allowed values: 'json', 'csv'" }
    ]);
  }

  const validatedRows = rawRows.map((row, idx) => {
    const res = saleRecordSchema.safeParse(row);
    if (!res.success) {
      const firstIssue = res.error.errors[0];
      const fieldPath = firstIssue?.path?.join('.') || 'record';
      throw new AppError(
        422,
        payload.format === 'csv' ? 'CSV_PARSE_ERROR' : 'MALFORMED_PAYLOAD',
        `Row ${idx + 1} validation failed on '${fieldPath}': ${firstIssue?.message}`,
        res.error.errors.map((err) => ({
          field: `records[${idx}].${err.path.join('.')}`,
          issue: err.message
        }))
      );
    }
    const data = res.data;
    const revenue =
      data.revenue !== undefined ? round2(data.revenue) : round2(data.quantity * data.unitPrice);
    return {
      ...data,
      unitPrice: round2(data.unitPrice),
      revenue
    };
  });

  const now = new Date().toISOString();
  let totalImportedRevenue = 0;

  db.transaction(() => {
    const stmt = db.prepare(
      `INSERT INTO sales_records (
        business_id, sale_date, product_name, category, channel,
        quantity, orders_count, unit_price, total_amount, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const row of validatedRows) {
      stmt.run(
        businessId,
        row.saleDate,
        row.productName,
        row.category?.trim() || null,
        row.channel,
        row.quantity,
        row.ordersCount,
        row.unitPrice,
        row.revenue,
        row.notes?.trim() || null,
        now,
        now
      );
      totalImportedRevenue = round2(totalImportedRevenue + row.revenue);
    }
  })();

  return {
    importedCount: validatedRows.length,
    failedCount: 0,
    totalImportedRevenue
  };
}

export function listSales(businessId, query) {
  const db = getDb();
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(query.limit) || 25));
  const offset = (page - 1) * limit;

  const conditions = ['business_id = ?'];
  const params = [businessId];

  if (query.startDate) {
    conditions.push('sale_date >= ?');
    params.push(query.startDate);
  }
  if (query.endDate) {
    conditions.push('sale_date <= ?');
    params.push(query.endDate);
  }
  if (query.category) {
    conditions.push('LOWER(COALESCE(category, \'\')) = LOWER(?)');
    params.push(query.category.trim());
  }
  if (query.channel) {
    conditions.push('channel = ?');
    params.push(query.channel.trim());
  }
  if (query.search) {
    conditions.push(
      '(LOWER(product_name) LIKE LOWER(?) OR LOWER(COALESCE(category, \'\')) LIKE LOWER(?) OR LOWER(COALESCE(notes, \'\')) LIKE LOWER(?))'
    );
    const term = `%${query.search.trim()}%`;
    params.push(term, term, term);
  }

  const whereClause = conditions.join(' AND ');

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS total FROM sales_records WHERE ${whereClause}`)
    .get(...params);

  const items = db
    .prepare(
      `SELECT * FROM sales_records
       WHERE ${whereClause}
       ORDER BY sale_date DESC, id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const totalItems = totalRow?.total ?? 0;

  return {
    items: items.map(formatSaleRow),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / limit))
    }
  };
}

export function updateSale(businessId, saleId, payload) {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM sales_records WHERE id = ? AND business_id = ?')
    .get(saleId, businessId);

  if (!existing) {
    throw new AppError(
      404,
      'SALE_NOT_FOUND',
      `Sales record with id ${saleId} was not found for business ${businessId}`,
      []
    );
  }

  const merged = {
    saleDate: payload.saleDate ?? existing.sale_date,
    productName: payload.productName ?? existing.product_name,
    category: payload.category !== undefined ? payload.category : existing.category,
    channel: payload.channel ?? existing.channel,
    quantity: payload.quantity ?? existing.quantity,
    ordersCount: payload.ordersCount ?? existing.orders_count,
    unitPrice: payload.unitPrice ?? existing.unit_price,
    revenue:
      payload.revenue !== undefined
        ? payload.revenue
        : payload.quantity !== undefined || payload.unitPrice !== undefined
          ? undefined
          : existing.total_amount,
    notes: payload.notes !== undefined ? payload.notes : existing.notes
  };

  const parsed = saleRecordSchema.parse(merged);
  const revenue =
    parsed.revenue !== undefined ? round2(parsed.revenue) : round2(parsed.quantity * parsed.unitPrice);
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE sales_records SET
      sale_date = ?,
      product_name = ?,
      category = ?,
      channel = ?,
      quantity = ?,
      orders_count = ?,
      unit_price = ?,
      total_amount = ?,
      notes = ?,
      updated_at = ?
     WHERE id = ? AND business_id = ?`
  ).run(
    parsed.saleDate,
    parsed.productName,
    parsed.category?.trim() || null,
    parsed.channel,
    parsed.quantity,
    parsed.ordersCount,
    round2(parsed.unitPrice),
    revenue,
    parsed.notes?.trim() || null,
    now,
    saleId,
    businessId
  );

  const updated = db.prepare('SELECT * FROM sales_records WHERE id = ?').get(saleId);
  return formatSaleRow(updated);
}

export function deleteSale(businessId, saleId) {
  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM sales_records WHERE id = ? AND business_id = ?')
    .get(saleId, businessId);

  if (!existing) {
    throw new AppError(
      404,
      'SALE_NOT_FOUND',
      `Sales record with id ${saleId} was not found for business ${businessId}`,
      []
    );
  }

  db.prepare('DELETE FROM sales_records WHERE id = ? AND business_id = ?').run(saleId, businessId);

  return {
    deletedId: saleId,
    deleted: true
  };
}

function addDays(dateStr, deltaDays) {
  const dt = new Date(`${dateStr}T00:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function diffDaysInclusive(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00.000Z`).getTime();
  const end = new Date(`${endDate}T00:00:00.000Z`).getTime();
  return Math.floor((end - start) / 86400000) + 1;
}

/**
 * Deterministic SQLite aggregations for sales analytics.
 */
export function getSalesAnalytics(businessId, query = {}) {
  const db = getDb();
  const granularity = query.granularity === 'weekly' ? 'weekly' : 'daily';

  let startDate = query.startDate;
  let endDate = query.endDate;

  if (startDate && !isValidIsoDate(startDate)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid startDate', [
      { field: 'startDate', issue: 'Must be a valid YYYY-MM-DD date' }
    ]);
  }
  if (endDate && !isValidIsoDate(endDate)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid endDate', [
      { field: 'endDate', issue: 'Must be a valid YYYY-MM-DD date' }
    ]);
  }

  if (!startDate || !endDate) {
    const bounds = db
      .prepare(
        `SELECT MIN(sale_date) AS minDate, MAX(sale_date) AS maxDate
         FROM sales_records WHERE business_id = ?`
      )
      .get(businessId);

    const today = new Date().toISOString().slice(0, 10);
    if (!endDate) {
      endDate = bounds?.maxDate || today;
    }
    if (!startDate) {
      startDate = bounds?.minDate || addDays(endDate, -29);
    }
  }

  if (startDate > endDate) {
    throw new AppError(400, 'INVALID_DATE_RANGE', 'startDate cannot be later than endDate', [
      { field: 'startDate', issue: 'Must be <= endDate' }
    ]);
  }

  const extraConditions = [];
  const extraParams = [];

  if (query.category) {
    extraConditions.push("LOWER(COALESCE(category, '')) = LOWER(?)");
    extraParams.push(query.category.trim());
  }
  if (query.channel) {
    extraConditions.push('channel = ?');
    extraParams.push(query.channel.trim());
  }
  if (query.product) {
    extraConditions.push('LOWER(product_name) LIKE LOWER(?)');
    extraParams.push(`%${query.product.trim()}%`);
  }

  const filterSql = extraConditions.length > 0 ? ` AND ${extraConditions.join(' AND ')}` : '';
  const baseParams = [businessId, startDate, endDate, ...extraParams];

  const summaryRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(total_amount), 0) AS totalRevenue,
         COALESCE(SUM(orders_count), 0) AS totalOrders,
         COALESCE(SUM(quantity), 0) AS totalUnitsSold
       FROM sales_records
       WHERE business_id = ? AND sale_date >= ? AND sale_date <= ?${filterSql}`
    )
    .get(...baseParams);

  const totalRevenue = round2(summaryRow?.totalRevenue ?? 0);
  const totalOrders = Number(summaryRow?.totalOrders ?? 0);
  const totalUnitsSold = Number(summaryRow?.totalUnitsSold ?? 0);
  const averageOrderValue = totalOrders > 0 ? round2(totalRevenue / totalOrders) : 0;

  // Previous equal-length window for deterministic period-over-period growth
  const windowDays = diffDaysInclusive(startDate, endDate);
  const prevEnd = addDays(startDate, -1);
  const prevStart = addDays(prevEnd, -(windowDays - 1));

  const prevRow = db
    .prepare(
      `SELECT COALESCE(SUM(total_amount), 0) AS prevRevenue
       FROM sales_records
       WHERE business_id = ? AND sale_date >= ? AND sale_date <= ?${filterSql}`
    )
    .get(businessId, prevStart, prevEnd, ...extraParams);

  const prevRevenue = round2(prevRow?.prevRevenue ?? 0);
  const revenueGrowthPercent =
    prevRevenue > 0 ? round2(((totalRevenue - prevRevenue) / prevRevenue) * 100) : 0;

  // Daily or weekly trend
  const dateExpr =
    granularity === 'weekly'
      ? "date(sale_date, '-' || ((cast(strftime('%w', sale_date) as integer) + 6) % 7) || ' days')"
      : 'sale_date';

  const trendRows = db
    .prepare(
      `SELECT
         ${dateExpr} AS date,
         ROUND(SUM(total_amount), 2) AS revenue,
         SUM(orders_count) AS orders,
         SUM(quantity) AS units
       FROM sales_records
       WHERE business_id = ? AND sale_date >= ? AND sale_date <= ?${filterSql}
       GROUP BY ${dateExpr}
       ORDER BY date ASC`
    )
    .all(...baseParams);

  // Product ranking
  const productRows = db
    .prepare(
      `SELECT
         product_name AS productName,
         COALESCE(MAX(category), 'Uncategorized') AS category,
         ROUND(SUM(total_amount), 2) AS revenue,
         SUM(quantity) AS units,
         SUM(orders_count) AS orders
       FROM sales_records
       WHERE business_id = ? AND sale_date >= ? AND sale_date <= ?${filterSql}
       GROUP BY LOWER(product_name)
       ORDER BY revenue DESC`
    )
    .all(...baseParams);

  const topProducts = productRows.slice(0, 5).map((p) => ({
    productName: p.productName,
    category: p.category,
    revenue: round2(p.revenue),
    units: p.units
  }));

  const weakProducts =
    productRows.length > 1
      ? [...productRows]
          .reverse()
          .slice(0, Math.min(5, productRows.length))
          .map((p) => ({
            productName: p.productName,
            category: p.category,
            revenue: round2(p.revenue),
            units: p.units
          }))
      : [];

  // Category breakdown
  const catRows = db
    .prepare(
      `SELECT
         COALESCE(NULLIF(TRIM(category), ''), 'Uncategorized') AS category,
         ROUND(SUM(total_amount), 2) AS revenue
       FROM sales_records
       WHERE business_id = ? AND sale_date >= ? AND sale_date <= ?${filterSql}
       GROUP BY COALESCE(NULLIF(TRIM(category), ''), 'Uncategorized')
       ORDER BY revenue DESC`
    )
    .all(...baseParams);

  const categoryBreakdown = catRows.map((c) => ({
    category: c.category,
    revenue: round2(c.revenue),
    sharePercent: totalRevenue > 0 ? round2((c.revenue / totalRevenue) * 100) : 0
  }));

  // Channel breakdown
  const chanRows = db
    .prepare(
      `SELECT
         channel,
         ROUND(SUM(total_amount), 2) AS revenue
       FROM sales_records
       WHERE business_id = ? AND sale_date >= ? AND sale_date <= ?${filterSql}
       GROUP BY channel
       ORDER BY revenue DESC`
    )
    .all(...baseParams);

  const channelBreakdown = chanRows.map((ch) => ({
    channel: ch.channel,
    revenue: round2(ch.revenue),
    sharePercent: totalRevenue > 0 ? round2((ch.revenue / totalRevenue) * 100) : 0
  }));

  // Weekday performance (averaged across daily totals)
  const weekdayRows = db
    .prepare(
      `SELECT
         CAST(strftime('%w', sale_date) AS INTEGER) AS weekdayIndex,
         ROUND(AVG(dailyRevenue), 2) AS avgRevenue,
         ROUND(SUM(dailyRevenue), 2) AS totalRevenue,
         COUNT(*) AS activeDays
       FROM (
         SELECT sale_date, SUM(total_amount) AS dailyRevenue
         FROM sales_records
         WHERE business_id = ? AND sale_date >= ? AND sale_date <= ?${filterSql}
         GROUP BY sale_date
       ) daily
       GROUP BY weekdayIndex
       ORDER BY avgRevenue DESC`
    )
    .all(...baseParams);

  const weekdayBreakdown = weekdayRows.map((w) => ({
    day: WEEKDAY_NAMES[w.weekdayIndex],
    avgRevenue: round2(w.avgRevenue),
    totalRevenue: round2(w.totalRevenue),
    activeDays: w.activeDays
  }));

  const strongestDay =
    weekdayBreakdown.length > 0
      ? { day: weekdayBreakdown[0].day, avgRevenue: weekdayBreakdown[0].avgRevenue }
      : null;

  const weakestDay =
    weekdayBreakdown.length > 0
      ? {
          day: weekdayBreakdown[weekdayBreakdown.length - 1].day,
          avgRevenue: weekdayBreakdown[weekdayBreakdown.length - 1].avgRevenue
        }
      : null;

  return {
    period: {
      startDate,
      endDate,
      granularity
    },
    summary: {
      totalRevenue,
      totalOrders,
      totalUnitsSold,
      averageOrderValue,
      revenueGrowthPercent
    },
    trend: trendRows.map((t) => ({
      date: t.date,
      revenue: round2(t.revenue),
      orders: t.orders,
      units: t.units
    })),
    topProducts,
    weakProducts,
    categoryBreakdown,
    channelBreakdown,
    weekdayPerformance: {
      strongestDay,
      weakestDay,
      breakdown: weekdayBreakdown
    }
  };
}
