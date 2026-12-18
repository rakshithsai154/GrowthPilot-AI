import { Router } from 'express';
import { z } from 'zod';
import * as memoryController from '../controllers/memoryController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireBusinessOwnership } from '../middleware/businessOwnership.js';

const router = Router({ mergeParams: true });

const retainSchema = z.object({
  sourceType: z.enum(['campaign_result', 'campaign_brief', 'manual_note']).optional().default('manual_note'),
  sourceId: z.coerce.number().int().positive().optional().nullable(),
  campaignId: z.coerce.number().int().positive().optional().nullable(),
  content: z.string({ required_error: 'Memory content is required for retain operation' }).trim().min(3, 'Must be a non-empty string').max(4000),
  tags: z.array(z.string().trim().min(1)).max(20).optional().default([])
});

const recallSchema = z.object({
  query: z.string({ required_error: 'Recall query string is required' }).trim().min(2, 'Must be a non-empty string').max(1000),
  limit: z.coerce.number().int().min(1).max(20).optional().default(5)
});

const reflectSchema = z.object({
  query: z.string({ required_error: 'Reflect query string is required' }).trim().min(2, 'Must be a non-empty string').max(1000)
});

router.use(requireAuth, requireBusinessOwnership);

router.post('/retain', validateRequest({ body: retainSchema }), asyncHandler(memoryController.retain));
router.post('/recall', validateRequest({ body: recallSchema }), asyncHandler(memoryController.recall));
router.post('/reflect', validateRequest({ body: reflectSchema }), asyncHandler(memoryController.reflect));
router.get('/logs', asyncHandler(memoryController.logs));

export default router;
