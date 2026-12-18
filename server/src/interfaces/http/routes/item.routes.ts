import { Router } from 'express';
import { z } from 'zod';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { validate } from '../../../middleware/validate.js';
import { parsePagination } from '../../../shared/pagination.js';
import { itemRepository } from '../../../infrastructure/db/repositories/item.repository.js';
import { AppError } from '../../../shared/AppError.js';

const createItemSchema = z.object({
  body: z.object({
    name: z.string().min(1),
    price: z.number().int().min(0),
    vatRate: z.number().min(0).max(100).default(5),
  }),
});

export const itemRouter = Router();

itemRouter.get('/', tenant, authorize('voucher.view'), async (req, res, next) => {
  try {
    const result = await itemRepository.list(req.ctx!, parsePagination(req.query));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

itemRouter.post(
  '/',
  tenant,
  authorize('master.manage'),
  validate(createItemSchema),
  async (req, res, next) => {
    try {
      const item = await itemRepository.create(req.ctx!, req.body);
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  },
);

itemRouter.patch('/:id', tenant, authorize('master.manage'), async (req, res, next) => {
  try {
    const item = await itemRepository.update(req.ctx!, String(req.params.id), req.body);
    if (!item) throw new AppError('NOT_FOUND', 'Item not found', 404);
    res.json({ item });
  } catch (err) {
    next(err);
  }
});
