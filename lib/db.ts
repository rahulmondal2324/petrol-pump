import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

const globalDb = globalThis as typeof globalThis & { forecourtDb?: PrismaClient };
export function database() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  return globalDb.forecourtDb ??= new PrismaClient({
    // The PostgreSQL adapter serializes and normalizes timestamps as UTC.
    // Keep every connection in UTC; format customer-facing times in IST.
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, options: '-c TimeZone=UTC' }),
  });
}

export function demoMode() {
  if (process.env.APP_MODE === 'demo') return true;
  if (process.env.APP_MODE === 'live') return false;
  throw new Error('Set APP_MODE to demo or live');
}
