import { Router } from 'express';
import { z } from 'zod';
import * as insightsController from '../controllers/insightsController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireBusinessOwnership } from '../middleware/businessOwnership.js';
import { isValidIsoDate } from '../services/salesService.js';

const router = Router({ mergeParams: true });

const generateInsightsSchema = z.object({
  startDate: z.string().refine(isValidIsoDate, 'Must be a valid YYYY-MM-DD date').optional(),
  endDate: z.string().refine(isValidIsoDate, 'Must be a valid YYYY-MM-DD date').optional(),
  focusArea: z.string().trim().max(500).optional(),
  useHindsightMemory: z.boolean().optional().default(true)
});

router.use(requireAuth, requireBusinessOwnership);

router.get('/', asyncHandler(insightsController.list));
router.post(
  '/generate',
  validateRequest({ body: generateInsightsSchema }),
  asyncHandler(insightsController.generate)
);

export default router;
