import { Router } from 'express';
import { tenant } from '../../../middleware/tenant.js';
import { authorize } from '../../../middleware/authorize.js';
import { reportService } from '../../../application/services/report.service.js';

export const reportRouter = Router();

reportRouter.get('/statement', tenant, authorize('report.view'), async (req, res, next) => {
  try {
    const data = await reportService.statement(req.ctx!, {
      accountId: req.query.accountId as string | undefined,
      partyId: req.query.partyId as string | undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

reportRouter.get('/trial-balance', tenant, authorize('report.view'), async (req, res, next) => {
  try {
    const data = await reportService.trialBalance(req.ctx!, false);
    if (req.query.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="trial-balance.csv"');
      res.send(reportService.toCsv(data.rows));
      return;
    }
    res.json(data);
  } catch (err) {
    next(err);
  }
});

reportRouter.get('/all-branches', tenant, authorize('report.all_branches'), async (req, res, next) => {
  try {
    const data = await reportService.trialBalance(req.ctx!, true);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

reportRouter.get('/day-book', tenant, authorize('report.view'), async (req, res, next) => {
  try {
    const items = await reportService.dayBook(req.ctx!, {
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined,
      type: req.query.type as string | undefined,
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

reportRouter.get('/pnl', tenant, authorize('report.view'), async (req, res, next) => {
  try {
    const data = await reportService.pnl(req.ctx!, false);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

reportRouter.get('/balance-sheet', tenant, authorize('report.view'), async (req, res, next) => {
  try {
    const data = await reportService.balanceSheet(req.ctx!, false);
    res.json(data);
  } catch (err) {
    next(err);
  }
});
