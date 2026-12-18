import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { validate } from '../../../middleware/validate.js';
import { loginSchema } from '../schemas/auth.schema.js';
import { tenant } from '../../../middleware/tenant.js';

export const authRouter = Router();

authRouter.post('/login', validate(loginSchema), authController.login);
authRouter.post('/refresh', authController.refresh);
authRouter.post('/logout', tenant, authController.logout);
authRouter.get('/me', tenant, authController.me);
