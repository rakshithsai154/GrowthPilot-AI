import { Router } from 'express';
import { HindsightClient } from '@vectorize-io/hindsight-client';
import { getDb } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { AppError, sendSuccess } from '../utils/response.js';
import authRoutes from './authRoutes.js';
import businessRoutes from './businessRoutes.js';
import salesRoutes from './salesRoutes.js';
import insightsRoutes from './insightsRoutes.js';
import { publicInfluencerRouter, businessInfluencerRouter } from './influencerRoutes.js';
import campaignRoutes from './campaignRoutes.js';
import { businessPosterRouter, posterItemRouter } from './posterRoutes.js';
import memoryRoutes from './memoryRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';

const router = Router();

async function checkHindsightHealth() {
  const apiUrl = (process.env.HINDSIGHT_API_URL ?? env.HINDSIGHT_API_URL ?? '').replace(/\/+$/, '');
  const apiKey = process.env.HINDSIGHT_API_KEY ?? env.HINDSIGHT_API_KEY ?? '';
  if (!apiUrl) {
    return 'unconfigured';
  }

  try {
    const client = new HindsightClient({
      baseUrl: apiUrl,
      ...(apiKey ? { apiKey } : {})
    });
    await client.getVersion({
      signal: AbortSignal.timeout(Math.min(env.HINDSIGHT_TIMEOUT_MS, 2500))
    });
    return 'reachable';
  } catch {
    return 'unreachable';
  }
}

router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    try {
      const db = getDb();
      db.prepare('SELECT 1 AS ok').get();
    } catch {
      throw new AppError(503, 'SERVICE_UNAVAILABLE', 'SQLite database health check failed', []);
    }

    const hindsightStatus = await checkHindsightHealth();

    return sendSuccess(res, {
      status: 'ok',
      services: {
        database: 'connected',
        hindsight: hindsightStatus
      },
      uptimeSeconds: Math.floor(process.uptime())
    });
  })
);

router.use('/auth', authRoutes);
router.use('/businesses', businessRoutes);
router.use('/businesses/:businessId/sales', salesRoutes);
router.use('/businesses/:businessId/insights', insightsRoutes);
router.use('/influencers', publicInfluencerRouter);
router.use('/businesses/:businessId/influencers', businessInfluencerRouter);
router.use('/businesses/:businessId/campaigns', campaignRoutes);
router.use('/businesses/:businessId/posters', businessPosterRouter);
router.use('/posters', posterItemRouter);
router.use('/businesses/:businessId/memory', memoryRoutes);
router.use('/businesses/:businessId/dashboard', dashboardRoutes);

export default router;
