import { Router } from 'express';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { validate } from '../../../middleware/validate.js';
import { voucherController } from '../controllers/voucher.controller.js';
import { createVoucherSchema, editVoucherSchema, cancelVoucherSchema } from '../schemas/voucher.schema.js';

export const voucherRouter = Router();

voucherRouter.get('/next-number', tenant, authorize('voucher.create'), voucherController.previewNextNumber);
voucherRouter.get('/', tenant, authorize('voucher.view'), voucherController.list);
voucherRouter.get('/:id', tenant, authorize('voucher.view'), voucherController.getById);
voucherRouter.post('/', tenant, authorize('voucher.post'), validate(createVoucherSchema), voucherController.create);
voucherRouter.patch('/:id', tenant, authorize('voucher.edit'), validate(editVoucherSchema), voucherController.edit);
voucherRouter.post('/:id/cancel', tenant, authorize('voucher.cancel'), validate(cancelVoucherSchema), voucherController.cancel);
voucherRouter.delete('/:id', tenant, authorize('voucher.delete'), voucherController.deleteDraft);
