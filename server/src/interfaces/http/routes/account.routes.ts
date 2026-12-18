import { Router } from 'express';
import { z } from 'zod';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { validate } from '../../../middleware/validate.js';
import { parsePagination } from '../../../shared/pagination.js';
import { accountRepository } from '../../../infrastructure/db/repositories/account.repository.js';
import { AppError } from '../../../shared/AppError.js';

const createAccountSchema = z.object({
  body: z.object({
    code: z.string().min(1).max(20),
    name: z.string().min(1),
    group: z.enum(['Asset', 'Liability', 'Equity', 'Income', 'Expense']),
  }),
});

export const accountRouter = Router();

accountRouter.get('/', tenant, authorize('voucher.view'), async (req, res, next) => {
  try {
    const result = await accountRepository.list(req.ctx!, parsePagination(req.query));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

accountRouter.post(
  '/',
  tenant,
  authorize('master.manage'),
  validate(createAccountSchema),
  async (req, res, next) => {
    try {
      const account = await accountRepository.create(req.ctx!, req.body);
      res.status(201).json({ account });
    } catch (err) {
      next(err);
    }
  },
);

accountRouter.patch('/:id', tenant, authorize('master.manage'), async (req, res, next) => {
  try {
    const account = await accountRepository.update(req.ctx!, String(req.params.id), req.body);
    if (!account) throw new AppError('NOT_FOUND', 'Account not found', 404);
    res.json({ account });
  } catch (err) {
    next(err);
  }
});
