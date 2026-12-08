import Decimal from 'decimal.js';

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
export const d = (x: Decimal.Value) => new Decimal(x);
export const money = (x: Decimal.Value) => d(x).toDecimalPlaces(2);
export const sum = (values: Decimal.Value[]) => values.reduce<Decimal>((a, x) => a.plus(x), d(0));
export const inr = (value: Decimal.Value) => '₹' + money(value).toFixed(2).replace(/\B(?=(\d{2})+\d\.)/g, ',').replace(/^-/, '−');

export function localPeriod(date: Date, cutoff: number) {
  return new Date(date.getTime() + (330 - cutoff) * 60_000).toISOString().slice(0, 10);
}
export const dateOnly = (date: string) => new Date(date + 'T00:00:00.000Z');
export const localInput = (date = new Date()) => new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 16);
export const publicWindow = (now: Date, cutoff: number) =>
  new Date(dateOnly(localPeriod(now, cutoff)).getTime() + (cutoff - 330) * 60_000);
export function meter(open: string, close: string, digits: number, change?: { kind: 'ROLLOVER' | 'REPLACEMENT'; oldEnd?: string; newStart?: string; evidence: string }) {
  const start = d(open), end = d(close), max = d(10).pow(digits);
  if (start.lt(0) || end.lt(0) || start.gte(max) || end.gte(max)) throw new Error('Totaliser outside meter range');
  if (change?.kind === 'ROLLOVER' && end.lt(start) && change.evidence) return max.minus(start).plus(end);
  if (change?.kind === 'REPLACEMENT' && change.evidence && change.oldEnd && change.newStart) {
    const oldEnd = d(change.oldEnd), newStart = d(change.newStart);
    if (oldEnd.gte(start) && oldEnd.lt(max) && newStart.gte(0) && end.gte(newStart)) return oldEnd.minus(start).plus(end.minus(newStart));
  }
  if (change || end.lt(start)) throw new Error('Meter event requires valid readings and evidence');
  return end.minus(start);
}
export function billable(gross: Decimal.Value, test: Decimal.Value, own: Decimal.Value) {
  const result = d(gross).minus(test).minus(own);
  if (result.lt(0)) throw new Error('Non-sale litres exceed gross issue');
  return result;
}
export function interpolate(depth: string, points: [string, string][]) {
  const target = d(depth);
  if (points.length < 2 || points.some(([x,y], i) => i > 0 && (d(x).lte(points[i-1][0]) || d(y).lt(points[i-1][1])))) throw new Error('Invalid calibration chart');
  if (target.lt(points[0][0]) || target.gt(points.at(-1)![0])) throw new Error('Dip outside chart');
  const index = Math.max(1, points.findIndex(([x]) => target.lte(x)));
  const [a, v] = points[index-1], [b, w] = points[index];
  return d(v).plus(target.minus(a).times(d(w).minus(v)).div(d(b).minus(a))).toDecimalPlaces(3);
}
export function issueCost(stock: Decimal.Value, value: Decimal.Value, qty: Decimal.Value) {
  if (d(qty).lt(0) || d(stock).lte(0) || d(qty).gt(stock)) throw new Error('Insufficient stock');
  return money(d(value).times(qty).div(stock));
}
export function expectedDrawer(float: string, sales: Decimal.Value[], movements: Decimal.Value[]) {
  return money(d(float).plus(sum(sales)).plus(sum(movements)));
}
export function csv(rows: (string | number)[][]) {
  return rows.map(row => row.map(x => {
    const value = String(x);
    const safe = /^[\s]*[=+@]|^[\s]*-(?!\d+(?:\.\d+)?$)|^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
}
export function parseCsv(input: string) {
  const rows: string[][] = [];
  let fields: string[] = [], field = '', quoted = false, after = false;
  for (let i = input.charCodeAt(0) === 0xfeff ? 1 : 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') { quoted = false; after = true; }
      else field += char;
    } else if (char === ',' || char === '\n' || char === '\r') {
      fields.push(field); field = ''; after = false;
      if (char !== ',') {
        rows.push(fields); fields = [];
        if (char === '\r' && input[i+1] === '\n') i++;
      }
    } else if (char === '"' && !field && !after) quoted = true;
    else if (after || char === '"') throw new Error('Malformed CSV field');
    else field += char;
  }
  if (quoted) throw new Error('Unclosed CSV quote');
  if (field || fields.length || after) rows.push([...fields, field]);
  return rows;
}
export function payroll(gross: string, employee: string, recovery: string, reimbursement: string, employer: string) {
  const net = money(d(gross).minus(employee).minus(recovery).plus(reimbursement));
  if (net.lt(0)) throw new Error('Deductions exceed earnings');
  return { net, cost: money(d(gross).plus(employer).plus(reimbursement)) };
}
