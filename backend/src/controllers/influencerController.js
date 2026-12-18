import * as influencerService from '../services/influencerService.js';
import { sendSuccess } from '../utils/response.js';

export function list(req, res) {
  const data = influencerService.listInfluencers(req.query);
  return sendSuccess(res, data, 200);
}

export function recommend(req, res) {
  const data = influencerService.recommendInfluencers(req.business, req.body);
  return sendSuccess(res, data, 200);
}

export async function negotiate(req, res) {
  const data = await influencerService.negotiateInfluencer(
    req.business,
    Number(req.params.influencerId),
    req.body
  );
  return sendSuccess(res, data, 201);
}

export function shortlist(req, res) {
  const data = influencerService.getShortlist(req.business.id, req.query);
  return sendSuccess(res, data, 200);
}

export function updateShortlist(req, res) {
  const data = influencerService.updateShortlistStatus(
    req.business.id,
    Number(req.params.recId),
    req.body.status
  );
  return sendSuccess(res, data, 200);
}
