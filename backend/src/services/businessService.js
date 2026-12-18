import { getDb } from '../config/db.js';
import { formatBusinessRow } from '../middleware/businessOwnership.js';
import { AppError } from '../utils/response.js';

export function createBusiness(userId, payload) {
  const db = getDb();
  const category = (payload.category || payload.industry || '').trim();
  if (!category) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Business profile validation failed', [
      { field: 'category', issue: 'Business category is required' }
    ]);
  }

  const now = new Date().toISOString();

  const created = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO businesses (
          user_id, name, industry, description, target_audience, location,
          brand_tone, currency, monthly_marketing_budget, contact_email, contact_phone,
          instagram_handle, whatsapp_business_number, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        payload.name.trim(),
        category,
        payload.description?.trim() || null,
        payload.targetAudience?.trim() || null,
        payload.location?.trim() || null,
        payload.brandTone?.trim() || 'friendly',
        (payload.currency || 'USD').trim().toUpperCase(),
        Number(payload.monthlyMarketingBudget ?? 0),
        payload.contactEmail?.trim() || null,
        payload.contactPhone?.trim() || null,
        payload.instagramHandle?.trim() || null,
        payload.whatsappBusinessNumber?.trim() || null,
        now,
        now
      );

    const businessId = info.lastInsertRowid;
    const bankId = `gp-business-${businessId}`;

    db.prepare('UPDATE businesses SET hindsight_bank_id = ? WHERE id = ?').run(bankId, businessId);

    return db.prepare('SELECT * FROM businesses WHERE id = ?').get(businessId);
  })();

  return formatBusinessRow(created);
}

export function listUserBusinesses(userId) {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM businesses WHERE user_id = ? ORDER BY id ASC')
    .all(userId);

  return {
    businesses: rows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.industry,
      location: row.location,
      currency: row.currency,
      monthlyMarketingBudget: row.monthly_marketing_budget,
      hindsightBankId: row.hindsight_bank_id,
      createdAt: row.created_at
    }))
  };
}

export function getBusinessById(businessId) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM businesses WHERE id = ?').get(businessId);
  if (!row) {
    throw new AppError(404, 'BUSINESS_NOT_FOUND', `Business profile with id ${businessId} was not found`);
  }
  return formatBusinessRow(row);
}

export function updateBusiness(businessId, payload) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM businesses WHERE id = ?').get(businessId);
  if (!existing) {
    throw new AppError(404, 'BUSINESS_NOT_FOUND', `Business profile with id ${businessId} was not found`);
  }

  const nextCategory = (payload.category ?? payload.industry ?? existing.industry).trim();
  if (!nextCategory) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Business profile validation failed', [
      { field: 'category', issue: 'Business category cannot be empty' }
    ]);
  }

  const now = new Date().toISOString();

  db.prepare(
    `UPDATE businesses SET
      name = ?,
      industry = ?,
      description = ?,
      target_audience = ?,
      location = ?,
      brand_tone = ?,
      currency = ?,
      monthly_marketing_budget = ?,
      contact_email = ?,
      contact_phone = ?,
      instagram_handle = ?,
      whatsapp_business_number = ?,
      updated_at = ?
     WHERE id = ?`
  ).run(
    (payload.name ?? existing.name).trim(),
    nextCategory,
    payload.description !== undefined ? (payload.description?.trim() || null) : existing.description,
    payload.targetAudience !== undefined
      ? (payload.targetAudience?.trim() || null)
      : existing.target_audience,
    payload.location !== undefined ? (payload.location?.trim() || null) : existing.location,
    payload.brandTone !== undefined ? (payload.brandTone?.trim() || 'friendly') : existing.brand_tone,
    payload.currency !== undefined
      ? (payload.currency?.trim().toUpperCase() || 'USD')
      : existing.currency,
    payload.monthlyMarketingBudget !== undefined
      ? Number(payload.monthlyMarketingBudget)
      : existing.monthly_marketing_budget,
    payload.contactEmail !== undefined
      ? (payload.contactEmail?.trim() || null)
      : existing.contact_email,
    payload.contactPhone !== undefined
      ? (payload.contactPhone?.trim() || null)
      : existing.contact_phone,
    payload.instagramHandle !== undefined
      ? (payload.instagramHandle?.trim() || null)
      : existing.instagram_handle,
    payload.whatsappBusinessNumber !== undefined
      ? (payload.whatsappBusinessNumber?.trim() || null)
      : existing.whatsapp_business_number,
    now,
    businessId
  );

  const updated = db.prepare('SELECT * FROM businesses WHERE id = ?').get(businessId);
  return formatBusinessRow(updated);
}
