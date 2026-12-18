import fs from 'node:fs';
import * as imageGenService from '../services/imageGenService.js';
import { sendSuccess } from '../utils/response.js';

export async function generate(req, res) {
  const poster = await imageGenService.generatePoster(req.business, req.body);
  return sendSuccess(res, poster, 201);
}

export function list(req, res) {
  const data = imageGenService.listBusinessPosters(req.business.id, req.query);
  return sendSuccess(res, data, 200);
}

export function getOne(req, res) {
  const data = imageGenService.getPosterDetails(Number(req.params.posterId), req.user.id);
  return sendSuccess(res, data, 200);
}

export function previewFile(req, res) {
  const info = imageGenService.getPosterBinary(Number(req.params.posterId), req.user.id, {
    incrementDownload: false
  });
  res.setHeader('Content-Type', info.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${info.inlineFilename}"`);
  return fs.createReadStream(info.fullPath).pipe(res);
}

export function downloadFile(req, res) {
  const info = imageGenService.getPosterBinary(Number(req.params.posterId), req.user.id, {
    incrementDownload: true
  });
  res.setHeader('Content-Type', info.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${info.attachmentFilename}"`);
  return fs.createReadStream(info.fullPath).pipe(res);
}

export function remove(req, res) {
  const data = imageGenService.deletePoster(Number(req.params.posterId), req.user.id);
  return sendSuccess(res, data, 200);
}
