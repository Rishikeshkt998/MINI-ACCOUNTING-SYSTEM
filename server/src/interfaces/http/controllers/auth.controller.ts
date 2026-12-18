import type { Request, Response, NextFunction } from 'express';
import { authService } from '../../../application/services/auth.service.js';
import { env } from '../../../config/env.js';

const REFRESH_COOKIE_NAME = 'refreshToken';

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
}

export const authController = {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = req.body as { email: string; password: string };
      const result = await authService.login(email, password);
      setRefreshCookie(res, result.refreshToken);
      res.status(200).json({
        accessToken: result.accessToken,
        user: result.user,
      });
    } catch (err) {
      next(err);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.cookies?.[REFRESH_COOKIE_NAME] as string;
      const result = await authService.refresh(token);
      setRefreshCookie(res, result.refreshToken);
      res.status(200).json({ accessToken: result.accessToken });
    } catch (err) {
      next(err);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      if (req.ctx?.userId) {
        await authService.logout(req.ctx.userId);
      }
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  },

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.me(req.ctx!.userId);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  },
};
