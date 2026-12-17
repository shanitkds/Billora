import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middlewares/authenticate';
import { loginLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import { loginSchema, refreshSchema } from '../validators/auth.validator';

/** Mounted by the gateway at /api/auth */
const router = Router();

router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/refresh', validate(refreshSchema), authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);

export default router;
