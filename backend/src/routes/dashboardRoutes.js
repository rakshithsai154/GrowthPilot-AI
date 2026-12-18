import { Router } from 'express';
import { z } from 'zod';
import * as dashboardController from '../controllers/dashboardController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireBusinessOwnership } from '../middleware/businessOwnership.js';

const router = Router({ mergeParams: true });

const dashboardQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional().default(30)
});

router.use(requireAuth, requireBusinessOwnership);

router.get(
  '/',
  validateRequest({ query: dashboardQuerySchema }),
  asyncHandler(dashboardController.getSummary)
);

export default router;
