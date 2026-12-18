import { getDb } from '../config/db.js';
import { AppError } from '../utils/response.js';

/**
 * Formats a SQLite businesses row into the API contract DTO.
 */
export function formatBusinessRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    category: row.industry,
    location: row.location,
    description: row.description,
    targetAudience: row.target_audience,
    brandTone: row.brand_tone,
    currency: row.currency,
    monthlyMarketingBudget: row.monthly_marketing_budget,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    instagramHandle: row.instagram_handle,
    whatsappBusinessNumber: row.whatsapp_business_number,
    hindsightBankId: row.hindsight_bank_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Verifies :businessId exists and belongs to req.user.id.
 * Attaches req.business when valid.
 */
export function requireBusinessOwnership(req, _res, next) {
  const rawId = req.params.businessId;
  const businessId = Number(rawId);

  if (!Number.isInteger(businessId) || businessId <= 0) {
    return next(
      new AppError(400, 'VALIDATION_ERROR', 'Invalid businessId parameter', [
        { field: 'businessId', issue: 'Must be a positive integer' }
      ])
    );
  }

  const db = getDb();
  const business = db.prepare('SELECT * FROM businesses WHERE id = ?').get(businessId);

  if (!business) {
    return next(
      new AppError(404, 'BUSINESS_NOT_FOUND', `Business profile with id ${businessId} was not found`, [])
    );
  }

  if (business.user_id !== req.user.id) {
    return next(
      new AppError(
        403,
        'FORBIDDEN_BUSINESS_ACCESS',
        'You do not have permission to access this business profile',
        []
      )
    );
  }

  req.business = formatBusinessRow(business);
  return next();
}
