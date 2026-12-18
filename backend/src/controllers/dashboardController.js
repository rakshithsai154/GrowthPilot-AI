import * as dashboardService from '../services/dashboardService.js';
import { sendSuccess } from '../utils/response.js';

export function getSummary(req, res) {
  const data = dashboardService.getDashboardSummary(req.business, req.query);
  return sendSuccess(res, data, 200);
}
