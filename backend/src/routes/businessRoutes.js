import { Router } from 'express';
import { z } from 'zod';
import * as businessController from '../controllers/businessController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireBusinessOwnership } from '../middleware/businessOwnership.js';

const router = Router();

const optionalContactEmail = z
  .union([z.string().trim().email('Must be a valid email address'), z.literal(''), z.null()])
  .optional();

const createBusinessSchema = z
  .object({
    name: z.string({ required_error: 'Business name is required' }).trim().min(1, 'Business name is required').max(150),
    category: z.string().trim().min(1).max(100).optional(),
    industry: z.string().trim().min(1).max(100).optional(),
    location: z.string().trim().max(150).optional().nullable(),
    description: z.string().trim().max(2000).optional().nullable(),
    targetAudience: z.string().trim().max(500).optional().nullable(),
    brandTone: z.string().trim().max(150).optional(),
    currency: z.string().trim().min(3).max(10).optional(),
    monthlyMarketingBudget: z.coerce.number().min(0, 'Budget must be non-negative').optional(),
    contactEmail: optionalContactEmail,
    contactPhone: z.string().trim().max(50).optional().nullable(),
    instagramHandle: z.string().trim().max(100).optional().nullable(),
    whatsappBusinessNumber: z.string().trim().max(50).optional().nullable()
  })
  .refine((data) => Boolean((data.category || data.industry || '').trim()), {
    message: 'Business category is required',
    path: ['category']
  });

const updateBusinessSchema = z.object({
  name: z.string().trim().min(1, 'Business name cannot be empty').max(150).optional(),
  category: z.string().trim().min(1, 'Category cannot be empty').max(100).optional(),
  industry: z.string().trim().min(1).max(100).optional(),
  location: z.string().trim().max(150).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  targetAudience: z.string().trim().max(500).optional().nullable(),
  brandTone: z.string().trim().max(150).optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  monthlyMarketingBudget: z.coerce.number().min(0, 'Budget must be non-negative').optional(),
  contactEmail: optionalContactEmail,
  contactPhone: z.string().trim().max(50).optional().nullable(),
  instagramHandle: z.string().trim().max(100).optional().nullable(),
  whatsappBusinessNumber: z.string().trim().max(50).optional().nullable()
});

router.use(requireAuth);

router.post('/', validateRequest({ body: createBusinessSchema }), asyncHandler(businessController.create));
router.get('/', asyncHandler(businessController.list));
router.get('/:businessId', requireBusinessOwnership, asyncHandler(businessController.getOne));
router.put(
  '/:businessId',
  requireBusinessOwnership,
  validateRequest({ body: updateBusinessSchema }),
  asyncHandler(businessController.update)
);

export default router;
