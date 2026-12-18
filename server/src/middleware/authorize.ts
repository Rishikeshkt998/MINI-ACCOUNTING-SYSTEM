import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../shared/AppError.js';
import { authRepository } from '../infrastructure/db/repositories/auth.repository.js';

const CACHE_TTL_MS = 60_000;
const permissionCache = new Map<string, { permissions: string[]; expiresAt: number }>();

export function clearPermissionCache(): void {
  permissionCache.clear();
}

async function getRolePermissions(roleId: string): Promise<string[]> {
  const now = Date.now();
  const cached = permissionCache.get(roleId);
  if (cached && cached.expiresAt > now) {
    return cached.permissions;
  }

  const permissions = await authRepository.findRolePermissions(roleId);
  permissionCache.set(roleId, { permissions, expiresAt: now + CACHE_TTL_MS });
  return permissions;
}

export function authorize(permission: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.ctx || !req.ctx.branchId || !req.ctx.roleId) {
        throw new AppError('FORBIDDEN', 'Active branch context is required', 403);
      }

      const permissions = await getRolePermissions(req.ctx.roleId);
      if (!permissions.includes(permission)) {
        throw new AppError('FORBIDDEN', `Missing permission: ${permission}`, 403);
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
