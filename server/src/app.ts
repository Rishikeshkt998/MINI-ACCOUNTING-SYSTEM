import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import {
  authRouter,
  branchRouter,
  accountRouter,
  partyRouter,
  itemRouter,
  taxRouter,
  periodRouter,
  roleRouter,
  voucherRouter,
  auditRouter,
  reportRouter,
} from './interfaces/http/index.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/branches', branchRouter);
  app.use('/api/accounts', accountRouter);
  app.use('/api/parties', partyRouter);
  app.use('/api/items', itemRouter);
  app.use('/api/taxes', taxRouter);
  app.use('/api/periods', periodRouter);
  app.use('/api/roles', roleRouter);
  app.use('/api/vouchers', voucherRouter);
  app.use('/api/audit', auditRouter);
  app.use('/api/reports', reportRouter);

  app.use(errorHandler);

  return app;
}
