import { Router } from 'express';
import { z } from 'zod';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { validate } from '../../../middleware/validate.js';
import { FinancialYearModel } from '../../../infrastructure/db/models/financialYear.model.js';
import { AppError } from '../../../shared/AppError.js';

const lockDateSchema = z.object({
  body: z.object({
    lockDate: z.string().datetime().nullable(),
  }),
});

export const periodRouter = Router();

periodRouter.get('/', tenant, authorize('voucher.view'), async (req, res, next) => {
  try {
    const items = await FinancialYearModel.find({ companyId: req.ctx!.companyId })
      .sort({ year: -1 })
      .lean();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

periodRouter.patch(
  '/:id/lock',
  tenant,
  authorize('period.lock'),
  validate(lockDateSchema),
  async (req, res, next) => {
    try {
      const fy = await FinancialYearModel.findOneAndUpdate(
        { _id: req.params.id, companyId: req.ctx!.companyId },
        { lockDate: req.body.lockDate ? new Date(req.body.lockDate) : null },
        { new: true },
      );
      if (!fy) throw new AppError('NOT_FOUND', 'Financial year not found', 404);
      res.json({ financialYear: fy });
    } catch (err) {
      next(err);
    }
  },
);
