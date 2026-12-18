import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../shared/AppError.js';
import { authRepository } from '../infrastructure/db/repositories/auth.repository.js';
import type { AccessTokenPayload } from '../application/services/auth.service.js';

export async function tenant(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('UNAUTHORIZED', 'Missing or invalid Authorization header', 401);
    }

    const token = authHeader.slice(7);
    let payload: AccessTokenPayload;
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    } catch {
      throw new AppError('UNAUTHORIZED', 'Invalid or expired access token', 401);
    }

    const branchId = req.headers['x-branch-id'] as string | undefined;
    if (!branchId) {
      req.ctx = {
        companyId: payload.companyId,
        branchId: '',
        userId: payload.userId,
        roleId: '',
        roleName: '',
      };
      next();
      return;
    }

    const membership = await authRepository.findMembership(payload.userId, branchId);
    if (!membership || String(membership.companyId) !== payload.companyId) {
      throw new AppError('FORBIDDEN', 'You do not have access to this branch', 403);
    }

    req.ctx = {
      companyId: payload.companyId,
      branchId,
      userId: payload.userId,
      roleId: String(membership.roleId._id),
      roleName: membership.roleId.name,
    };

    next();
  } catch (err) {
    next(err);
  }
}
