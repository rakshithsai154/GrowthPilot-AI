import { Router } from 'express';
import { z } from 'zod';
import * as authController from '../controllers/authController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

const registerSchema = z.object({
  name: z.string({ required_error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string({ required_error: 'Email is required' }).trim().email('Must be a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128)
});

const loginSchema = z.object({
  email: z.string({ required_error: 'Email is required' }).trim().email('Must be a valid email address'),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required')
});

router.post('/register', validateRequest({ body: registerSchema }), asyncHandler(authController.register));
router.post('/login', validateRequest({ body: loginSchema }), asyncHandler(authController.login));
router.get('/me', requireAuth, asyncHandler(authController.me));
router.post('/logout', requireAuth, asyncHandler(authController.logout));

export default router;
