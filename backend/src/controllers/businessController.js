import * as businessService from '../services/businessService.js';
import { sendSuccess } from '../utils/response.js';

export function create(req, res) {
  const business = businessService.createBusiness(req.user.id, req.body);
  return sendSuccess(res, business, 201);
}

export function list(req, res) {
  const data = businessService.listUserBusinesses(req.user.id);
  return sendSuccess(res, data, 200);
}

export function getOne(req, res) {
  return sendSuccess(res, req.business, 200);
}

export function update(req, res) {
  const updated = businessService.updateBusiness(req.business.id, req.body);
  return sendSuccess(res, updated, 200);
}
