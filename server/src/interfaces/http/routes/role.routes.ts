import { Router } from 'express';
import { z } from 'zod';
import { tenant } from '../../../middleware/tenant.js';
import { authorize, clearPermissionCache } from '../../../middleware/authorize.js';
import { validate } from '../../../middleware/validate.js';
import { RoleModel } from '../../../infrastructure/db/models/role.model.js';
import { AppError } from '../../../shared/AppError.js';

const updatePermissionsSchema = z.object({
  body: z.object({
    permissions: z.array(z.string()),
  }),
});

export const roleRouter = Router();

roleRouter.get('/', tenant, authorize('role.manage'), async (req, res, next) => {
  try {
    const items = await RoleModel.find({ companyId: req.ctx!.companyId }).sort({ name: 1 }).lean();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

roleRouter.patch(
  '/:id/permissions',
  tenant,
  authorize('role.manage'),
  validate(updatePermissionsSchema),
  async (req, res, next) => {
    try {
      const role = await RoleModel.findOneAndUpdate(
        { _id: req.params.id, companyId: req.ctx!.companyId },
        { permissions: req.body.permissions },
        { new: true },
      );
      if (!role) throw new AppError('NOT_FOUND', 'Role not found', 404);
      clearPermissionCache();
      res.json({ role });
    } catch (err) {
      next(err);
    }
  },
);
