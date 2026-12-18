import * as hindsightService from '../services/hindsightService.js';
import { sendSuccess } from '../utils/response.js';

export async function retain(req, res) {
  const data = await hindsightService.retainMemory(req.business, req.body);
  return sendSuccess(res, data, 201);
}

export async function recall(req, res) {
  const data = await hindsightService.recallMemories(req.business, req.body);
  return sendSuccess(res, data, 200);
}

export async function reflect(req, res) {
  const data = await hindsightService.reflectOnMemories(req.business, req.body);
  return sendSuccess(res, data, 200);
}

export function logs(req, res) {
  const data = hindsightService.getMemoryLogs(req.business, req.query);
  return sendSuccess(res, data, 200);
}
