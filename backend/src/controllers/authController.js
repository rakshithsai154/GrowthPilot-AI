import * as authService from '../services/authService.js';
import { sendSuccess } from '../utils/response.js';

export async function register(req, res) {
  const data = await authService.registerUser(req.body);
  return sendSuccess(res, data, 201);
}

export async function login(req, res) {
  const data = await authService.loginUser(req.body);
  return sendSuccess(res, data, 200);
}

export async function me(req, res) {
  const data = authService.getCurrentUserProfile(req.user.id);
  return sendSuccess(res, data, 200);
}

export async function logout(req, res) {
  const data = authService.logoutUser(req.user.id);
  return sendSuccess(res, data, 200);
}
