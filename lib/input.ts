import { z } from 'zod';
import { roles } from './access.ts';
export const text = z.string().trim().min(1).max(240);
export const note = z.string().trim().min(1).max(2000);
export const id = z.uuid();
export const numberText = z.string().regex(/^\d{1,11}(?:\.\d{1,3})?$/, 'Use a positive decimal with up to three places');
export const priceText = z.string().regex(/^\d{1,11}(?:\.\d{1,2})?$/, 'Use rupees with up to two decimal places');
export const signedMoney = z.string().regex(/^-?\d{1,11}(?:\.\d{1,2})?$/);
export const date = z.iso.date();
export const time = z.iso.datetime({offset:true,local:true})
  .transform(x => new Date(/[Z]|[+-]\d\d:\d\d$/.test(x) ? x : x + '+05:30'));
const list = <T extends z.ZodType>(element: T, max = 30) => z.array(element).min(1).max(max);
export const methods = ['CASH','UPI','CARD','FLEET_CARD','BANK','VOUCHER','CREDIT'] as const;
const tender = z.object({ method: z.enum(methods), amount: priceText, reference: text.optional() });
const closeMeter = z.object({
  nozzleId: id, close: numberText, test: numberText.default('0'), returned: numberText.default('0'), own: numberText.default('0'),
  evidence: note.optional(), change: z.object({ kind: z.enum(['ROLLOVER','REPLACEMENT']), oldEnd: numberText.optional(), newStart: numberText.optional(), evidence: note }).optional(),
});
const source = { sourceId: id };
const terms = z.object({ name: text, reference: text, detail: note });
export const input = {
  outlet: z.object({ name: text, address: note, district: text, phone: text, hours: text, omc: text, dealerCode: text, cutoff: z.coerce.number().int().min(0).max(1439), priceCutoff: z.coerce.number().int().min(0).max(1439), authorisedBrand: z.boolean(), details: z.record(z.string(), z.string().max(500)) }),
  equipment: z.object({ code: text, name: text, nameBn: text, tank: text, dispenser: text, nozzle: text, capacity: numberText, usable: numberText, digits: z.coerce.number().int().min(3).max(10), basis: z.enum(['AMBIENT','COMPENSATED']), verifiedUntil: date, chartVersion: text, points: list(z.tuple([numberText, numberText]), 300) }),
  opening: z.object({ entries: list(z.object({ tankId: id, litres: numberText, value: priceText })), cash: priceText, bank: signedMoney, advance: priceText, payable: priceText, receivable: priceText, approve: z.literal(true), evidence: note }),
  staffAccount: z.object({ email:z.email().max(200),name:text,password:z.string().min(14).max(200),totp:z.string().regex(/^(?:[a-f0-9]{2}){20,32}$/i).optional(),roles:list(z.object({role:z.enum(roles)}),roles.length) }),
  price: z.object({ rows: list(z.object({ productId: id, outletCode: text, rate: priceText, effective: time, provider: text, reference: text, evidence: note }), 100), approve: z.boolean(), confirmUnusual: z.boolean().default(false) }),
  indent: z.object({ productId: id, quantity: numberText, reference: text, detail: note }),
  indentApprove: z.object({ ...source, reference: text }),
  delivery: z.object({ indentId: id.optional(), reference: text, truck: text, depot: text, document: text, status: z.enum(['RELEASED','HELD']), evidence: note, lines: list(z.object({ tankId: id, invoiced: numberText, dispatched: numberText, received: numberText, accepted: numberText, basis: z.enum(['AMBIENT','COMPENSATED']), value: priceText, compartment: text, density: numberText, referenceTemp: text, before: numberText, after: numberText, water: numberText, seal: text })), }),
  dip: z.object({ tankId: id, depth: numberText, water: numberText, temperature: text.optional(), detail: note }),
  transfer: z.object({ from: id, to: id, quantity: numberText, detail: note }),
  shiftOpen: z.object({ label: text, supervisor: text, float: priceText, meters: list(z.object({ nozzleId: id, open: numberText, attendant: text })), evidence: note }),
  shiftClose: z.object({ shiftId: id, meters: list(closeMeter), denominations: z.array(z.object({ value: priceText, count: z.coerce.number().int().min(0).max(10000) })).min(1).max(20), signature: text, evidence: note }),
  shiftReview: z.object({ ...source, evidence: note }),
  boundary: z.object({ shiftId: id, nozzleId: id, reading: numberText, nonSale: numberText.default('0'), evidence: note }),
  observation: z.object({ shiftId: id, nozzleId: id, reading: numberText, observedRate: priceText, evidence: note }),
  observationResolve: z.object({ ...source, evidence: note }),
  sale: z.object({ shiftId: id, customerId: id.optional(), mode: z.enum(['ITEMISED','RESIDUAL']).default('ITEMISED'), lines: list(z.object({ nozzleId: id.optional(), skuId: id.optional(), quantity: numberText.optional(), amount: priceText.optional(), at: time.optional() }).refine(x => Boolean(x.nozzleId) !== Boolean(x.skuId) && Boolean(x.quantity) !== Boolean(x.amount), 'Choose one item and one quantity or amount')), tenders: list(tender, 8), authorisation: note.optional() }),
  refund: z.object({ ...source, reason: note }),
  cash: z.object({ shiftId: id, dropId:id.optional(), direction: z.enum(['DROP','PETTY','OTHER','BANK_FROM_SAFE','BANK_FROM_DRAWER']), amount: priceText, reference: text, detail: note }),
  supplier: terms,
  advance: z.object({ supplierId: id, amount: priceText, reference: text }),
  invoice: z.object({ supplierId: id, receiptId: id.optional(), amount: priceText, reference: text, due: date, detail: note }),
  allocate: z.object({ ...source, amount: priceText, reference: text }),
  settlement: z.object({ method: z.enum(['UPI','CARD','FLEET_CARD','VOUCHER']), gross: priceText, fee: priceText, reference: text, matches: list(z.object({ saleId: id, amount: priceText }), 100) }),
  fleet: terms.extend({ limit: priceText, days: z.coerce.number().int().min(0).max(365) }),
  collection: z.object({ customerId: id, shiftId: id.optional(), method: z.enum(['CASH','BANK','UPI']), amount: priceText, reference: text }),
  sku: terms.extend({ unit: text, rate: priceText, quantity: numberText, value: priceText, taxRate: priceText }),
  skuReceive: z.object({ ...source, quantity: numberText, value: priceText, reference: text }),
  bill: z.object({ supplierId: id, category: text, amount: priceText, reference: text, due: date, servicePeriod: text, detail: note, utility: z.object({ consumer: text, meter: text, previous: numberText, current: numberText, multiplier: numberText, billed: numberText, readingType: z.enum(['Actual','Estimated','Changed','Rollover']), varianceReason: note.optional(), lines: note }).optional() }),
  payment: z.object({ ...source, amount: priceText, reference: text }),
  employee: terms.extend({ basis: z.enum(['MONTHLY','DAILY','HOURLY']), status: z.enum(['EMPLOYEE','CONTRACTOR']), start: date }),
  attendance: z.object({ employeeId: id, month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), units: numberText, detail: note }),
  wage: z.object({ employeeId: id, attendanceId: id, gross: priceText, employee: priceText, employer: priceText, recovery: priceText, reimbursement: priceText, rule: note, evidence: note }),
  compliance: terms.extend({ due: date, authority: text, status: z.enum(['NEEDS_REVIEW','REVIEWED','EXPIRED','RESOLVED']) }),
  maintenance: terms.extend({ tankId: id.optional(), status: z.enum(['OPEN','HOLD','RELEASE','COMPLETE']) }),
  periodLock: z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), checks: z.literal(true), evidence: note }),
  periodReopen: z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), evidence: note }),
  businessClose: z.object({ date, evidence: note }),
  journal: z.object({ reference: text, detail: note, lines: list(z.object({ account: text, debit: priceText, credit: priceText, party: text.optional() })) }),
  reverse: z.object({ ...source, reason: note }),
  issue: z.object({ shiftId: id.optional(), detail: note, reference: text }),
  issueResolve: z.object({ ...source, evidence: note }),
};
export type Kind = keyof typeof input;
