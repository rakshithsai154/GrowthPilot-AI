import { Router } from 'express';
import { z } from 'zod';
import * as salesController from '../controllers/salesController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireBusinessOwnership } from '../middleware/businessOwnership.js';
import { ALLOWED_CHANNELS, isValidIsoDate } from '../services/salesService.js';

const router = Router({ mergeParams: true });

const saleIdParams = z.object({
  businessId: z.coerce.number().int().positive(),
  saleId: z.coerce.number().int().positive()
});

const createSaleSchema = z.object({
  saleDate: z.string({ required_error: 'saleDate is required' }).refine(isValidIsoDate, 'Must be a valid YYYY-MM-DD date'),
  productName: z.string({ required_error: 'productName is required' }).trim().min(1, 'productName is required').max(200),
  category: z.string().trim().max(100).optional().nullable(),
  channel: z.enum(ALLOWED_CHANNELS).optional().default('in_store'),
  quantity: z.coerce.number().int('Quantity must be an integer').positive('Quantity must be an integer greater than 0'),
  ordersCount: z.coerce.number().int('ordersCount must be an integer').positive('ordersCount must be > 0').optional().default(1),
  unitPrice: z.coerce.number().min(0, 'unitPrice must be >= 0'),
  revenue: z.coerce.number().min(0, 'revenue must be >= 0').optional(),
  notes: z.string().trim().max(1000).optional().nullable()
});

const updateSaleSchema = createSaleSchema.partial();

const importSchema = z.object({
  format: z.enum(['json', 'csv']),
  records: z.array(z.record(z.any())).optional(),
  csvText: z.string().optional()
});

router.use(requireAuth, requireBusinessOwnership);

router.get('/analytics', asyncHandler(salesController.analytics));
router.get('/', asyncHandler(salesController.list));
router.post('/', validateRequest({ body: createSaleSchema }), asyncHandler(salesController.create));
router.post('/import', validateRequest({ body: importSchema }), asyncHandler(salesController.importBulk));
router.put(
  '/:saleId',
  validateRequest({ params: saleIdParams, body: updateSaleSchema }),
  asyncHandler(salesController.update)
);
router.delete(
  '/:saleId',
  validateRequest({ params: saleIdParams }),
  asyncHandler(salesController.remove)
);

export default router;
