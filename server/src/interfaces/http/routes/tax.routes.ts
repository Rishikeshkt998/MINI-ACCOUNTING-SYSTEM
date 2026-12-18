import { Router } from 'express';
import { z } from 'zod';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { validate } from '../../../middleware/validate.js';
import { TaxModel } from '../../../infrastructure/db/models/tax.model.js';

const createTaxSchema = z.object({
  body: z.object({
    name: z.string().min(1),
    rate: z.number().min(0).max(100),
  }),
});

export const taxRouter = Router();

taxRouter.get('/', tenant, authorize('voucher.view'), async (req, res, next) => {
  try {
    const items = await TaxModel.find({ companyId: req.ctx!.companyId }).sort({ rate: -1 }).lean();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

taxRouter.post(
  '/',
  tenant,
  authorize('master.manage'),
  validate(createTaxSchema),
  async (req, res, next) => {
    try {
      const tax = await TaxModel.create({ companyId: req.ctx!.companyId, ...req.body });
      res.status(201).json({ tax });
    } catch (err) {
      next(err);
    }
  },
);
