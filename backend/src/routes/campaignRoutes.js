import { Router } from 'express';
import { z } from 'zod';
import * as campaignController from '../controllers/campaignController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireBusinessOwnership } from '../middleware/businessOwnership.js';
import { RESULT_CHANNELS } from '../services/campaignResultsService.js';

const router = Router({ mergeParams: true });

const campaignParamsSchema = z.object({
  businessId: z.coerce.number().int().positive(),
  campaignId: z.coerce.number().int().positive()
});

const createCampaignSchema = z.object({
  title: z.string({ required_error: 'Title is required' }).trim().min(2).max(200),
  goal: z.string({ required_error: 'Goal is required' }).trim().min(2).max(100),
  targetProduct: z.string().trim().max(200).optional().nullable(),
  targetAudience: z.string().trim().max(500).optional().nullable(),
  offerDetails: z.string().trim().max(500).optional().nullable(),
  budget: z.coerce.number().min(0, 'Budget must be >= 0').optional().default(0),
  targetChannels: z.array(z.string()).optional().default(['instagram', 'whatsapp'])
});

const updateCampaignSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  goal: z.string().trim().min(2).max(100).optional(),
  targetProduct: z.string().trim().max(200).optional().nullable(),
  targetAudience: z.string().trim().max(500).optional().nullable(),
  offerDetails: z.string().trim().max(500).optional().nullable(),
  budget: z.coerce.number().min(0, 'Budget must be >= 0').optional(),
  targetChannels: z.array(z.string()).optional(),
  status: z.string().optional()
});

const generateCampaignSchema = z.object({
  campaignId: z.coerce.number().int().positive().optional().nullable(),
  title: z.string({ required_error: 'Title is required' }).trim().min(2).max(200),
  goal: z.string({ required_error: 'Goal is required' }).trim().min(2).max(100),
  targetProduct: z.string().trim().max(200).optional().nullable(),
  targetAudience: z.string().trim().max(500).optional().nullable(),
  offerDetails: z.string().trim().max(500).optional().nullable(),
  targetChannels: z.array(z.string()).optional().default(['instagram', 'whatsapp']),
  budget: z.coerce.number().min(0, 'Budget must be >= 0').optional().default(0),
  generatePoster: z.boolean().optional().default(false),
  posterAspectRatio: z.enum(['1:1', '4:5', '9:16', '16:9']).optional().default('4:5'),
  posterStyle: z.string().trim().max(200).optional()
});

const instagramContentSchema = z.object({
  format: z.enum(['feed_post', 'reel', 'story', 'carousel']).optional().default('feed_post'),
  tone: z.string().trim().max(150).optional(),
  variantsCount: z.coerce.number().int().min(1, 'variantsCount must be between 1 and 5').max(5, 'variantsCount must be between 1 and 5').optional().default(2),
  hashtagCount: z.coerce.number().int().min(0).max(30).optional().default(8),
  includeHashtags: z.boolean().optional().default(true),
  customInstructions: z.string().trim().max(500).optional()
});

const whatsappContentSchema = z.object({
  audienceSegment: z
    .enum(['vip_regulars', 'new_leads', 'corporate_gifting', 'general'])
    .optional()
    .default('vip_regulars'),
  tone: z.string().trim().max(150).optional(),
  variantsCount: z.coerce.number().int().min(1, 'variantsCount must be between 1 and 5').max(5, 'variantsCount must be between 1 and 5').optional().default(2),
  includeEmojis: z.boolean().optional().default(true),
  customInstructions: z.string().trim().max(500).optional()
});

const resultParamsSchema = z.object({
  businessId: z.coerce.number().int().positive(),
  campaignId: z.coerce.number().int().positive(),
  resultId: z.coerce.number().int().positive()
});

const resultBodySchema = z.object({
  channelUsed: z.enum(RESULT_CHANNELS),
  reach: z.coerce.number().int().min(0, 'Must be >= 0').optional().default(0),
  views: z.coerce.number().int().min(0, 'Must be >= 0').optional().default(0),
  clicks: z.coerce.number().int().min(0, 'Must be >= 0').optional().default(0),
  enquiries: z.coerce.number().int().min(0, 'Must be >= 0').optional().default(0),
  likes: z.coerce.number().int().min(0, 'Must be >= 0').optional().default(0),
  comments: z.coerce.number().int().min(0, 'Must be >= 0').optional().default(0),
  shares: z.coerce.number().int().min(0, 'Must be >= 0').optional().default(0),
  orders: z.coerce.number().int().min(0, 'Must be >= 0').optional().default(0),
  revenue: z.coerce.number().min(0, 'Must be >= 0').optional().default(0),
  campaignCost: z.coerce.number().min(0, 'Must be >= 0').optional().default(0),
  reportedPeriod: z.string().trim().max(100).optional().nullable(),
  qualitativeNotes: z.string().trim().max(2000).optional().nullable(),
  syncToHindsight: z.boolean().optional().default(true)
});

router.use(requireAuth, requireBusinessOwnership);

router.get('/', asyncHandler(campaignController.list));
router.post('/', validateRequest({ body: createCampaignSchema }), asyncHandler(campaignController.create));
router.post(
  '/generate',
  validateRequest({ body: generateCampaignSchema }),
  asyncHandler(campaignController.generate)
);
router.get(
  '/:campaignId',
  validateRequest({ params: campaignParamsSchema }),
  asyncHandler(campaignController.getOne)
);
router.put(
  '/:campaignId',
  validateRequest({ params: campaignParamsSchema, body: updateCampaignSchema }),
  asyncHandler(campaignController.update)
);
router.post(
  '/:campaignId/contents/instagram',
  validateRequest({ params: campaignParamsSchema, body: instagramContentSchema }),
  asyncHandler(campaignController.generateInstagram)
);
router.post(
  '/:campaignId/contents/whatsapp',
  validateRequest({ params: campaignParamsSchema, body: whatsappContentSchema }),
  asyncHandler(campaignController.generateWhatsApp)
);
router.post(
  '/:campaignId/results',
  validateRequest({ params: campaignParamsSchema, body: resultBodySchema }),
  asyncHandler(campaignController.logResult)
);
router.get(
  '/:campaignId/results',
  validateRequest({ params: campaignParamsSchema }),
  asyncHandler(campaignController.getResults)
);
router.put(
  '/:campaignId/results/:resultId',
  validateRequest({ params: resultParamsSchema, body: resultBodySchema.partial() }),
  asyncHandler(campaignController.updateResult)
);

export default router;
