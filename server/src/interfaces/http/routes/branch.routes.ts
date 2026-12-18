import { Router } from 'express';
import { z } from 'zod';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { validate } from '../../../middleware/validate.js';
import { branchRepository } from '../../../infrastructure/db/repositories/branch.repository.js';
import { AppError } from '../../../shared/AppError.js';

const createBranchSchema = z.object({
  body: z.object({
    name: z.string().min(1),
    code: z.string().min(2).max(10),
    currency: z.string().length(3).default('AED'),
  }),
});

export const branchRouter = Router();

branchRouter.get('/', tenant, async (req, res, next) => {
  try {
    const items = await branchRepository.list(req.ctx!);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

branchRouter.post(
  '/',
  tenant,
  authorize('branch.manage'),
  validate(createBranchSchema),
  async (req, res, next) => {
    try {
      const branch = await branchRepository.create(req.ctx!, req.body);
      res.status(201).json({ branch });
    } catch (err) {
      next(err);
    }
  },
);

branchRouter.patch('/:id', tenant, authorize('branch.manage'), async (req, res, next) => {
  try {
    const branch = await branchRepository.update(req.ctx!, String(req.params.id), req.body);
    if (!branch) throw new AppError('NOT_FOUND', 'Branch not found', 404);
    res.json({ branch });
  } catch (err) {
    next(err);
  }
});
