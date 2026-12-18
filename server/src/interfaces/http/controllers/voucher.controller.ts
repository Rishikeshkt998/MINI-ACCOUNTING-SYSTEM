import type { NextFunction, Request, Response } from 'express';
import { voucherService } from '../../../application/services/voucher.service.js';
import { parsePagination } from '../../../shared/pagination.js';
import type { VoucherType, VoucherStatus } from '../../../infrastructure/db/models/voucher.model.js';

export const voucherController = {
  async previewNextNumber(req: Request, res: Response, next: NextFunction) {
    try {
      const type = (req.query.type as VoucherType) || 'SI';
      const fy = (req.query.fy as string) || '2026';
      const number = await voucherService.previewNextNumber(req.ctx!, type, fy);
      res.json({ number });
    } catch (err) {
      next(err);
    }
  },

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const pagination = parsePagination(req.query);
      const result = await voucherService.list(req.ctx!, {
        ...pagination,
        type: req.query.type as VoucherType | undefined,
        status: req.query.status as VoucherStatus | undefined,
        partyId: req.query.partyId as string | undefined,
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await voucherService.getById(req.ctx!, String(req.params.id));
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const idempotencyKey = req.headers['idempotency-key'] as string | undefined;
      const result = await voucherService.create(req.ctx!, {
        ...req.body,
        idempotencyKey,
        ip: req.ip,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async edit(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await voucherService.edit(req.ctx!, String(req.params.id), {
        ...req.body,
        ip: req.ip,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async cancel(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await voucherService.cancel(req.ctx!, String(req.params.id), req.body.reason, req.ip);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async deleteDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await voucherService.deleteDraft(req.ctx!, String(req.params.id), req.ip);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
