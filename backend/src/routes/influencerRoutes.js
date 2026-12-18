import { Router } from 'express';
import { z } from 'zod';
import * as influencerController from '../controllers/influencerController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireBusinessOwnership } from '../middleware/businessOwnership.js';
import { SHORTLIST_STATUSES } from '../services/influencerService.js';

export const publicInfluencerRouter = Router();
publicInfluencerRouter.use(requireAuth);
publicInfluencerRouter.get('/', asyncHandler(influencerController.list));

export const businessInfluencerRouter = Router({ mergeParams: true });
businessInfluencerRouter.use(requireAuth, requireBusinessOwnership);

const recommendSchema = z.object({
  goal: z.string().trim().max(500).optional(),
  category: z.string().trim().max(100).optional(),
  location: z.string().trim().max(150).optional(),
  maxBudget: z.coerce.number().min(0).optional(),
  preferredPlatform: z.enum(['instagram', 'youtube', 'tiktok', 'multi']).optional(),
  limit: z.coerce.number().int().min(1).max(20).optional().default(5)
});

const negotiateParamsSchema = z.object({
  businessId: z.coerce.number().int().positive(),
  influencerId: z.coerce.number().int().positive()
});

const negotiateBodySchema = z.object({
  campaignId: z.coerce.number().int().positive().optional().nullable(),
  campaignGoal: z.string().trim().max(500).optional(),
  proposedDeliverables: z.array(z.string().trim().min(1)).max(10).optional(),
  targetBudget: z.coerce.number().min(0).optional()
});

const updateShortlistParamsSchema = z.object({
  businessId: z.coerce.number().int().positive(),
  recId: z.coerce.number().int().positive()
});

const updateShortlistBodySchema = z.object({
  status: z.enum(SHORTLIST_STATUSES, {
    errorMap: () => ({
      message: `Must be one of: ${SHORTLIST_STATUSES.join(', ')}`
    })
  })
});

businessInfluencerRouter.post(
  '/recommend',
  validateRequest({ body: recommendSchema }),
  asyncHandler(influencerController.recommend)
);

businessInfluencerRouter.post(
  '/:influencerId/negotiate',
  validateRequest({ params: negotiateParamsSchema, body: negotiateBodySchema }),
  asyncHandler(influencerController.negotiate)
);

businessInfluencerRouter.get('/shortlist', asyncHandler(influencerController.shortlist));

businessInfluencerRouter.patch(
  '/shortlist/:recId',
  validateRequest({ params: updateShortlistParamsSchema, body: updateShortlistBodySchema }),
  asyncHandler(influencerController.updateShortlist)
);
