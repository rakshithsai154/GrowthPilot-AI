import * as campaignService from '../services/campaignContentService.js';
import * as campaignResultsService from '../services/campaignResultsService.js';
import { sendSuccess } from '../utils/response.js';

export function create(req, res) {
  const data = campaignService.createCampaign(req.business.id, req.body);
  return sendSuccess(res, data, 201);
}

export function list(req, res) {
  const data = campaignService.listCampaigns(req.business.id, req.query);
  return sendSuccess(res, data, 200);
}

export function getOne(req, res) {
  const data = campaignService.getCampaignDetails(req.business.id, Number(req.params.campaignId));
  return sendSuccess(res, data, 200);
}

export function update(req, res) {
  const data = campaignService.updateCampaign(
    req.business.id,
    Number(req.params.campaignId),
    req.body
  );
  return sendSuccess(res, data, 200);
}

export async function generate(req, res) {
  const data = await campaignService.generateCampaign(req.business, req.body);
  return sendSuccess(res, data, 201);
}

export async function generateInstagram(req, res) {
  const data = await campaignService.generateInstagramContent(
    req.business,
    Number(req.params.campaignId),
    req.body
  );
  return sendSuccess(res, data, 201);
}

export async function generateWhatsApp(req, res) {
  const data = await campaignService.generateWhatsAppContent(
    req.business,
    Number(req.params.campaignId),
    req.body
  );
  return sendSuccess(res, data, 201);
}

export async function logResult(req, res) {
  const data = await campaignResultsService.logCampaignResult(
    req.business,
    Number(req.params.campaignId),
    req.body
  );
  return sendSuccess(res, data, 201);
}

export function getResults(req, res) {
  const data = campaignResultsService.getCampaignResults(
    req.business.id,
    Number(req.params.campaignId)
  );
  return sendSuccess(res, data, 200);
}

export async function updateResult(req, res) {
  const data = await campaignResultsService.updateCampaignResult(
    req.business,
    Number(req.params.campaignId),
    Number(req.params.resultId),
    req.body
  );
  return sendSuccess(res, data, 200);
}
