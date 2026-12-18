import { Router } from 'express';
import { z } from 'zod';
import * as posterController from '../controllers/posterController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireBusinessOwnership } from '../middleware/businessOwnership.js';

export const businessPosterRouter = Router({ mergeParams: true });
businessPosterRouter.use(requireAuth, requireBusinessOwnership);

const generatePosterSchema = z
  .object({
    campaignId: z.coerce.number().int().positive().optional().nullable(),
    title: z.string({ required_error: 'Poster title is required' }).trim().min(2).max(150),
    businessName: z.string().trim().max(120).optional(),
    headlineText: z.string().trim().max(140).optional(),
    subheadlineText: z.string().trim().max(240).optional().nullable(),
    offerText: z.string().trim().max(100).optional().nullable(),
    discountText: z.string().trim().max(60).optional().nullable(),
    productName: z.string().trim().max(100).optional().nullable(),
    priceText: z.string().trim().max(40).optional().nullable(),
    contactInfo: z.string().trim().max(150).optional().nullable(),
    visualPrompt: z.string().trim().max(600).optional().nullable(),
    aspectRatio: z.enum(['1:1', '4:5', '9:16', '16:9']).optional().default('4:5'),
    format: z.enum(['png', 'webp']).optional().default('png'),
    layoutStyle: z.enum(['showcase', 'hero-top', 'full-bleed', 'editorial']).optional().default('showcase'),
    stylePreset: z.string().trim().max(120).optional().default('warm editorial'),
    primaryColor: z.string().trim().max(20).optional(),
    accentColor: z.string().trim().max(20).optional(),
    logoDataUrl: z.string().max(7_000_000).optional().nullable(),
    heroImageDataUrl: z.string().max(12_000_000).optional().nullable(),
    useAiSuggestions: z.boolean().optional().default(false)
  })
  .refine(
    (data) => Boolean((data.headlineText && data.headlineText.trim().length >= 2) || data.useAiSuggestions),
    {
      message: 'headlineText is required unless useAiSuggestions is enabled',
      path: ['headlineText']
    }
  );

businessPosterRouter.get('/', asyncHandler(posterController.list));
businessPosterRouter.post(
  '/generate',
  validateRequest({ body: generatePosterSchema }),
  asyncHandler(posterController.generate)
);

export const posterItemRouter = Router();
posterItemRouter.use(requireAuth);

const posterIdParams = z.object({
  posterId: z.coerce.number().int().positive()
});

posterItemRouter.get('/:posterId', validateRequest({ params: posterIdParams }), asyncHandler(posterController.getOne));
posterItemRouter.get(
  '/:posterId/file',
  validateRequest({ params: posterIdParams }),
  asyncHandler(posterController.previewFile)
);
posterItemRouter.get(
  '/:posterId/download',
  validateRequest({ params: posterIdParams }),
  asyncHandler(posterController.downloadFile)
);
posterItemRouter.delete(
  '/:posterId',
  validateRequest({ params: posterIdParams }),
  asyncHandler(posterController.remove)
);
