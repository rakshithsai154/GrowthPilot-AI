import * as salesService from '../services/salesService.js';
import { sendSuccess } from '../utils/response.js';

export function create(req, res) {
  const sale = salesService.createSale(req.business.id, req.body);
  return sendSuccess(res, sale, 201);
}

export function importBulk(req, res) {
  const summary = salesService.importSales(req.business.id, req.body);
  return sendSuccess(res, summary, 201);
}

export function list(req, res) {
  const result = salesService.listSales(req.business.id, req.query);
  return sendSuccess(res, result, 200);
}

export function update(req, res) {
  const updated = salesService.updateSale(req.business.id, Number(req.params.saleId), req.body);
  return sendSuccess(res, updated, 200);
}

export function remove(req, res) {
  const deleted = salesService.deleteSale(req.business.id, Number(req.params.saleId));
  return sendSuccess(res, deleted, 200);
}

export function analytics(req, res) {
  const data = salesService.getSalesAnalytics(req.business.id, req.query);
  return sendSuccess(res, data, 200);
}
