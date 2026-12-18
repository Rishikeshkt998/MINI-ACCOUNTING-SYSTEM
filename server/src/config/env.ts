import 'dotenv/config';
import dns from 'node:dns';
import { z } from 'zod';

// Local DNS resolver (127.0.0.1) is unreliable on this machine; use public resolvers for SRV lookups.
dns.setServers(['8.8.8.8', '1.1.1.1']);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/mini_accounting?replicaSet=rs0'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev_access_secret_change_me_in_prod'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev_refresh_secret_change_me_in_prod'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
