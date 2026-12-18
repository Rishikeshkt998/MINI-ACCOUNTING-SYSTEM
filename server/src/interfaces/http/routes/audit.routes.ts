import { Router } from 'express';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { parsePagination } from '../../../shared/pagination.js';
import { auditRepository } from '../../../infrastructure/db/repositories/audit.repository.js';

export const auditRouter = Router();

auditRouter.get('/', tenant, authorize('audit.view'), async (req, res, next) => {
  try {
    const result = await auditRepository.list(req.ctx!, parsePagination(req.query));
    res.json(result);
  } catch (err) {
    next(err);
  }
});
