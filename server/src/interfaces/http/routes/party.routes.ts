import { Router } from 'express';
import { z } from 'zod';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { validate } from '../../../middleware/validate.js';
import { parsePagination } from '../../../shared/pagination.js';
import { partyRepository } from '../../../infrastructure/db/repositories/party.repository.js';
import { AppError } from '../../../shared/AppError.js';

const createPartySchema = z.object({
  body: z.object({
    type: z.enum(['Customer', 'Supplier']),
    name: z.string().min(1),
    creditLimit: z.number().int().min(0).default(0),
    accountId: z.string().min(1),
    currency: z.string().length(3).default('AED'),
  }),
});

export const partyRouter = Router();

partyRouter.get('/', tenant, authorize('voucher.view'), async (req, res, next) => {
  try {
    const result = await partyRepository.list(req.ctx!, parsePagination(req.query));
    res.json(result);
  } catch (err) {
    next(err);
  }
});

partyRouter.post(
  '/',
  tenant,
  authorize('master.manage'),
  validate(createPartySchema),
  async (req, res, next) => {
    try {
      const party = await partyRepository.create(req.ctx!, req.body);
      res.status(201).json({ party });
    } catch (err) {
      next(err);
    }
  },
);

partyRouter.patch('/:id', tenant, authorize('master.manage'), async (req, res, next) => {
  try {
    const party = await partyRepository.update(req.ctx!, String(req.params.id), req.body);
    if (!party) throw new AppError('NOT_FOUND', 'Party not found', 404);
    res.json({ party });
  } catch (err) {
    next(err);
  }
});
