import * as insightsService from '../services/insightsService.js';
import { sendSuccess } from '../utils/response.js';

export async function generate(req, res) {
  const insight = await insightsService.generateInsights(req.business, req.body);
  return sendSuccess(res, insight, 201);
}

export function list(req, res) {
  const data = insightsService.listInsights(req.business.id, req.query);
  return sendSuccess(res, data, 200);
}
