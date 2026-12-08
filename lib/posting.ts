import type { z } from 'zod';
import type Decimal from 'decimal.js';
import type { Prisma } from '../generated/prisma/client.ts';
import { database, demoMode } from './db.ts';
import { d, money, sum, dateOnly, localPeriod } from './calc.ts';
import { allowed, type Permission } from './access.ts';
import { input, type Kind } from './input.ts';
import { operations } from './trade.ts';
import { finances } from './finance.ts';

export function U(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
export type Actor = { id: string; outletId: string; roles: string[] };
export type Line = { account: string; debit: string; credit: string; party?: string };
export type EventData = { data: Prisma.InputJsonValue; sourceId?: string; shiftId?: string; document?: string;
  lines?: Line[]; movements?: Prisma.MovementUncheckedCreateWithoutEventInput[];
  sales?: Prisma.SaleLineUncheckedCreateWithoutEventInput[]; tenders?: Prisma.TenderCreateWithoutEventInput[] };
export type Ctx = Awaited<ReturnType<typeof context>>;
export type Handler<K extends Kind> = (ctx: Ctx, data: z.output<typeof input[K]>) => Promise<EventData | null>;
export const states: Record<Kind, Permission> = {
  outlet:'setup',equipment:'setup',opening:'setup',staffAccount:'setup',price:'prices',indent:'delivery',indentApprove:'close',delivery:'delivery',dip:'delivery',transfer:'delivery',
  shiftOpen:'shift',shiftClose:'close',shiftReview:'close',boundary:'shift',observation:'shift',observationResolve:'close',sale:'sale',refund:'close',cash:'collection',
  supplier:'finance',advance:'finance',invoice:'finance',allocate:'finance',settlement:'finance',fleet:'finance',collection:'collection',
  sku:'delivery',skuReceive:'delivery',bill:'finance',payment:'finance',employee:'payroll',attendance:'payroll',wage:'payroll',
  compliance:'compliance',maintenance:'compliance',periodLock:'finance',periodReopen:'setup',businessClose:'close',journal:'finance',reverse:'finance',issue:'shift',issueResolve:'close',
};
export const A = {
  inventory:'1200 Fuel inventory', retail:'1210 Shop inventory', drawer:'1000 Drawer cash', safe:'1010 Safe cash', bank:'1020 Bank',
  advance:'1300 Supplier advances', receivable:'1100 Fleet receivable', clearing:'1110 Tender clearing', employeeAdvance:'1320 Employee advances',
  payable:'2000 Supplier payable', grni:'2010 Goods received pending invoice', tax:'2020 Output tax', wage:'2100 Wages payable',
  statutory:'2110 Employee deductions payable', employer:'2120 Employer contributions payable', equity:'3000 Opening equity',
  sales:'4000 Fuel sales', retailSales:'4010 Shop sales', income:'4090 Other income', cogs:'5000 Fuel COGS', retailCogs:'5010 Shop COGS',
  own:'6100 Generator fuel', test:'6110 Test fuel retained', fee:'6200 Tender fees', petty:'6300 Petty cash expense',
  utility:'6400 Electricity expense', wages:'6500 Gross wages', contributions:'6510 Employer contributions', reimbursement:'6520 Reimbursements',
};
export function line(account: string, amount: Decimal.Value, side: 'D' | 'C', party?: string): Line {
  const value = money(amount);
  if (value.isNegative()) return line(account, value.neg(), side === 'D' ? 'C' : 'D', party);
  return { account, debit: side === 'D' ? value.toFixed(2) : '0', credit: side === 'C' ? value.toFixed(2) : '0', party };
}
export const pair = (debit: string, credit: string, value: Decimal.Value, debitParty?: string, creditParty?: string) =>
  [line(debit, value, 'D', debitParty), line(credit, value, 'C', creditParty)];
export const tenderAccount = (method: string) =>
  method === 'CASH' ? A.drawer : method === 'BANK' ? A.bank : method === 'CREDIT' ? A.receivable : A.clearing;

async function context(tx: Prisma.TransactionClient, actor: Actor, happened: Date, dayOverride?: string) {
  const outlet = await tx.outlet.findUniqueOrThrow({ where: { id: actor.outletId } });
  if (outlet.demo !== demoMode()) throw new Error('Invalid outlet');
  const day = dayOverride ?? localPeriod(happened, outlet.cutoff);
  const businessDate = dateOnly(day);
  const outletId = outlet.id;
  const event = async (id: string, kind: string) => tx.event.findFirstOrThrow({
    where: { id, outletId, kind }, include: { journal: true, saleLines: true, tenders: true, movements: true, followups: true },
  });
  const tank = (id: string) => tx.tank.findFirstOrThrow({ where: { id, outletId }, include: { product: true } });
  const nozzle = (id: string) => tx.nozzle.findFirstOrThrow({ where: { id, dispenser: { outletId }, tank: { outletId } }, include: { tank: { include: { product: true } } } });
  const shift = async (id: string, open = true) => {
    const found = await tx.shift.findFirstOrThrow({ where: { id, outletId } });
    if (open && (found.closed || found.opened > happened)) throw new Error('Shift is closed or the entry predates opening');
    return found;
  };
  const stock = async (tankId: string, asOf?:Date) => {
    const total = await tx.movement.aggregate({ where: { tankId, event: { outletId,happened:asOf?{lte:asOf}:undefined } }, _sum: { litres: true, value: true } });
    return { quantity: d(total._sum.litres?.toString() ?? 0), value: d(total._sum.value?.toString() ?? 0) };
  };
  const balance = async (account: string, party?: string) => {
    const total = await tx.journalLine.aggregate({ where: { account, party, event: { outletId } }, _sum: { debit: true, credit: true } });
    return d(total._sum.debit?.toString() ?? 0).minus(total._sum.credit?.toString() ?? 0);
  };
  return { tx, actor, outlet, outletId, happened, day, businessDate, event, tank, nozzle, shift, stock, balance };
}
export function dataOf<T>(record: { data: Prisma.JsonValue }) { return record.data as T; }
export function stored(value: unknown): Prisma.InputJsonValue { return JSON.parse(JSON.stringify(value)); }

const handlers: { [K in Kind]: Handler<K> } = { ...operations, ...finances };
class PreviewComplete extends Error {}
export async function post<K extends Kind>(actor: Actor, kind: K, key: string, raw: unknown, happened: Date, preview=false) {
  if (!allowed(actor.roles, states[kind])) throw new Error('Permission denied');
  const payload = input[kind].parse(raw) as z.output<typeof input[K]>;
  if (happened.getTime() > Date.now() + 60_000 || !Number.isFinite(happened.getTime())) throw new Error('Posting date must be current or historical');
  try { return await database().$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Outlet" WHERE id = ${actor.outletId} FOR UPDATE`;
    const ctx = await context(tx, actor, happened, kind==='businessClose'?input.businessClose.parse(raw).date:undefined);
    const prior = await tx.event.findUnique({ where: { outletId_key: { outletId: ctx.outletId, key } } });
    if (prior) {
      if (prior.kind !== kind || prior.userId !== actor.id) throw new Error('Posting reference already used');
      return { id: prior.id, message: 'Already posted' };
    }
    if (kind !== 'periodReopen') {
      const period = await tx.period.findUnique({ where: { outletId_month: { outletId: ctx.outletId, month: ctx.day.slice(0,7) } } });
      if (period?.locked) throw new Error('Accounting period is locked');
    }
    if (!ctx.outlet.active && !['outlet','equipment','opening','price','staffAccount'].includes(kind)) throw new Error('Approve opening balances first');
    if (['sale','shiftOpen','shiftClose','cash','boundary','observation','delivery','transfer'].includes(kind)) {
      const closed = await tx.event.findFirst({ where: { outletId: ctx.outletId, kind: 'businessClose', businessDate: ctx.businessDate } });
      if (closed) throw new Error('Business day is closed');
    }
    const result = await handlers[kind](ctx, payload);
    if (!result) return { message: 'Preview complete. No entries posted.' };
    const { lines = [], movements = [], sales = [], tenders = [], ...rest } = result;
    if (movements.length) {
      const later = await tx.movement.findFirst({where:{tankId:{in:movements.map(m=>m.tankId)},event:{outletId:ctx.outletId,happened:{gt:happened}}}});
      if(later)throw new Error('A later stock posting exists. Review the valuation before backdating this movement.');
    }
    if (!sum(lines.map(x => x.debit)).eq(sum(lines.map(x => x.credit)))) throw new Error('Unbalanced posting');
    const record = await tx.event.create({ data: {
      ...rest, outletId: ctx.outletId, key, kind, userId: actor.id, happened, businessDate: ctx.businessDate,
      journal: { create: lines.filter(x => d(x.debit).gt(0) || d(x.credit).gt(0)) },
      movements: { create: movements }, saleLines: { create: sales }, tenders: { create: tenders },
    } });
    if (kind === 'sku') {
      await tx.journalLine.updateMany({where:{eventId:record.id,account:A.retail},data:{party:record.id}});
    }
    if (preview) throw new PreviewComplete();
    return { id: record.id, message: 'Posted' };
  }, { timeout: 20000 }); }
  catch(error){
    if(error instanceof PreviewComplete)return {message:'Validated without posting'};
    throw error;
  }
}
