import test from 'node:test';
import assert from 'node:assert/strict';
import { billable, csv, d, expectedDrawer, inr, interpolate, issueCost, localPeriod, meter, money, parseCsv, payroll, publicWindow, sum } from '../lib/calc.ts';
import { allowed } from '../lib/access.ts';

test('meter, test return and own use reconcile independently',()=>{
  const gross=meter('10000','11020',6);
  assert.equal(billable(gross,10,10).toString(),'1000');
  const book=d(5000).plus(2000).minus(gross).plus(10);
  assert.equal(book.toString(),'5990');
  assert.equal(d(5985).minus(book).toString(),'-5');
});
test('06:00 IST is a distinct pricing window',()=>{
  const before=new Date('2026-11-10T05:59:00+05:30'), after=new Date('2026-11-10T06:00:00+05:30');
  assert.equal(localPeriod(before,360),'2026-11-09');
  assert.equal(localPeriod(after,360),'2026-11-10');
  assert.equal(publicWindow(after,360).toISOString(),'2026-11-10T00:30:00.000Z');
  assert.equal(sum([money(d(40).times(100)),money(d(60).times(102))]).toString(),'10120');
});
test('drawer excludes digital tenders and later deposits from safe',()=>{
  const expected=expectedDrawer('2000',[15000],[1500,-400,-10000]);
  assert.equal(expected.toString(),'8100');
  assert.equal(d(8000).minus(expected).toString(),'-100');
});
test('moving average and INR rounding',()=>{
  const value=d(100).times(80).plus(d(100).times(90));
  const cost=issueCost(200,value,50);
  assert.equal(cost.toString(),'4250');
  assert.equal(value.minus(cost).toString(),'12750');
  assert.equal(d(5000).minus(cost).toString(),'750');
  assert.equal(money('1.005').toFixed(2),'1.01');
  assert.equal(inr('12345678.50'),'₹1,23,45,678.50');
});
test('payroll employee, employer and reimbursement effects are separated',()=>{
  const p=payroll('20000','1000','500','300','900');
  assert.equal(p.net.toString(),'18800');
  assert.equal(p.cost.toString(),'21200');
});
test('meter rollover and replacement need evidence',()=>{
  assert.equal(meter('99990','10',5,{kind:'ROLLOVER',evidence:'reading'}).toString(),'20');
  assert.equal(meter('200','10',5,{kind:'REPLACEMENT',oldEnd:'210',newStart:'1',evidence:'ticket'}).toString(),'19');
  assert.throws(()=>meter('200','10',5),/evidence/);
});
test('dip interpolation rejects out of range and invalid charts',()=>{
  assert.equal(interpolate('598.5',[['0','0'],['1000','10000']]).toString(),'5985');
  assert.throws(()=>interpolate('1001',[['0','0'],['1000','10000']]),/outside/);
  assert.throws(()=>interpolate('9',[['10','0'],['1','99']]),/Invalid/);
});
test('CSV parsing preserves evidence and export neutralises formulas',()=>{
  const input='dealer,notes\r\nDEMO,"line one\r\nline ""two"""\r\n';
  assert.deepEqual(parseCsv(input),[['dealer','notes'],['DEMO','line one\r\nline "two"']]);
  assert.match(csv([['=HYPERLINK("x")','-12.5']]),/"'=HYPERLINK/);
  assert.throws(()=>parseCsv('a,"b'),/Unclosed/);
});
test('operating and audit roles cannot post payroll',()=>{
  assert.equal(allowed(['cashier'],'payroll'),false);
  assert.equal(allowed(['auditor'],'finance'),false);
  assert.equal(allowed(['payroll'],'payroll'),true);
});
