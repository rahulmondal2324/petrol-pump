import { A, U, dataOf, line, pair, stored, tenderAccount, type Handler } from './posting.ts';
import { d, dateOnly, money, payroll, sum } from './calc.ts';

const cash: Handler<'cash'> = async (c,x) => {
  U(d(x.amount).gt(0),'Enter a positive amount');
  const shift = await c.shift(x.shiftId,x.direction!=='BANK_FROM_SAFE');
  const map = {
    DROP:[A.safe,A.drawer],PETTY:[A.petty,A.drawer],OTHER:[A.drawer,A.income],
    BANK_FROM_SAFE:[A.bank,A.safe],BANK_FROM_DRAWER:[A.bank,A.drawer],
  };
  const [debit,credit] = map[x.direction];
  const available = credit === A.drawer ? await c.balance(A.drawer,shift.id) : credit === A.safe ? await c.balance(A.safe) : null;
  U(!available || available.gte(x.amount),'Insufficient cash for this movement');
  if(x.direction==='BANK_FROM_SAFE'){
    U(x.dropId,'Select the matched safe drop');
    const drop=await c.event(x.dropId,'cash');
    const data=dataOf<{direction:string;amount:string}>(drop);
    const sent=sum(drop.followups.filter(e=>e.kind==='cash').map(e=>dataOf<{amount:string}>(e).amount));
    U(drop.shiftId===shift.id&&data.direction==='DROP'&&drop.happened<=c.happened&&d(data.amount).minus(sent).gte(x.amount),'The selected drop cannot fund this deposit');
  }else U(!x.dropId,'Safe drop matching is only for deposits from the safe');
  return {data:stored(x),sourceId:x.dropId,shiftId:shift.id,document:'CASH:'+x.reference,lines:pair(debit,credit,x.amount,debit===A.drawer?shift.id:undefined,credit===A.drawer?shift.id:undefined)};
};
const supplier: Handler<'supplier'> = async (_c,x)=>({data:stored(x),document:'SUPPLIER:'+x.reference});
const advance: Handler<'advance'> = async (c,x)=>{
  await c.event(x.supplierId,'supplier');
  U(d(x.amount).gt(0),'Enter a positive amount');
  return {data:stored(x),sourceId:x.supplierId,document:'ADVANCE:'+x.reference,lines:pair(A.advance,A.bank,x.amount,x.supplierId)};
};
const invoice: Handler<'invoice'> = async (c,x)=>{
  await c.event(x.supplierId,'supplier');
  U(d(x.amount).gt(0),'Enter a positive amount');
  let goods = d(0);
  if (x.receiptId) {
    const receipt=await c.event(x.receiptId,'delivery');
    U(!receipt.followups.some(e=>e.kind==='invoice'),'Delivery is already linked to an invoice');
    goods=sum(receipt.journal.filter(l=>l.account===A.grni).map(l=>l.credit.toString()));
    U(goods.gt(0),'Release held stock before matching its value');
  }
  const gaps=d(x.amount).minus(goods);
  return {data:stored({...x,unmatched:gaps}),sourceId:x.receiptId??x.supplierId,document:'INVOICE:'+x.supplierId+':'+x.reference,
    lines:[line(A.grni,goods,'D'),line('1330 Unmatched supplier invoice',gaps,'D',x.supplierId),line(A.payable,x.amount,'C',x.supplierId)]};
};
const allocationBalance = (amount:string, followups:{kind:string;data:unknown}[]) =>
  d(amount).minus(sum(followups.filter(e=>['payment','allocate'].includes(e.kind)).map(e=>(e.data as {amount:string}).amount)));
const allocate: Handler<'allocate'> = async (c,x)=>{
  const invoice=await c.event(x.sourceId,'invoice');
  const data=dataOf<{supplierId:string;amount:string}>(invoice);
  U(d(x.amount).gt(0) && allocationBalance(data.amount,invoice.followups).gte(x.amount) &&
    (await c.balance(A.advance,data.supplierId)).gte(x.amount),'Allocation exceeds advance or invoice balance');
  return {data:stored(x),sourceId:invoice.id,document:'ALLOCATION:'+x.reference,lines:pair(A.payable,A.advance,x.amount,data.supplierId,data.supplierId)};
};
const settlement: Handler<'settlement'> = async(c,x)=>{
  const gross=d(x.gross), fee=d(x.fee);
  U(gross.gt(0)&&fee.lte(gross)&&sum(x.matches.map(m=>m.amount)).eq(gross),'Match the full gross amount and validate deductions');
  U(new Set(x.matches.map(m=>m.saleId)).size===x.matches.length,'Use one row per receipt');
  for(const match of x.matches){
    const sale=await c.event(match.saleId,'sale');
    U(!sale.followups.some(f=>f.kind==='refund'),'Refunded receipt requires a bank reconciliation adjustment');
    const available=sum(sale.tenders.filter(t=>t.method===x.method).map(t=>t.amount.toString()));
    const settlements=await c.tx.event.findMany({where:{outletId:c.outletId,kind:'settlement'}});
    const used=sum(settlements.flatMap(s=>{
      const data=dataOf<typeof x>(s);
      return data.method===x.method ? data.matches.filter(m=>m.saleId===sale.id).map(m=>m.amount) : [];
    }));
    U(d(match.amount).gt(0)&&available.minus(used).gte(match.amount),'Settlement exceeds the receipt’s unsettled amount');
  }
  return {data:stored(x),document:'SETTLEMENT:'+x.method+':'+x.reference,
    lines:[line(A.bank,gross.minus(fee),'D'),line(A.fee,fee,'D'),line(A.clearing,gross,'C',x.method)]};
};
const fleet: Handler<'fleet'> = async(_c,x)=>({data:stored(x),document:'FLEET:'+x.reference});
const collection: Handler<'collection'> = async(c,x)=>{
  await c.event(x.customerId,'fleet');
  if(x.shiftId) await c.shift(x.shiftId);
  U(x.method!=='CASH'||x.shiftId,'Cash collection requires an open shift');
  U(d(x.amount).gt(0)&&(await c.balance(A.receivable,x.customerId)).gte(x.amount),'Collection exceeds outstanding fleet balance');
  return {data:stored(x),sourceId:x.customerId,shiftId:x.shiftId,document:'COLLECTION:'+x.reference,
    lines:pair(tenderAccount(x.method),A.receivable,x.amount,x.method==='CASH'?x.shiftId:x.method==='UPI'?'UPI':undefined,x.customerId)};
};
const sku: Handler<'sku'> = async(c,x)=>{
  U(d(x.rate).gt(0)&&d(x.taxRate).lte(100)&&(d(x.quantity).gt(0)||d(x.value).isZero()),'Check retail rate, tax rate and opening value');
  const product=await c.tx.product.create({data:{outletId:c.outletId,code:x.reference,name:x.name,nameBn:x.name,unit:x.unit,fuel:false}});
  return {data:stored({...x,productId:product.id}),document:'SKU:'+x.reference,lines:pair(A.retail,A.equity,x.value)};
};
const skuReceive: Handler<'skuReceive'> = async(c,x)=>{
  const sku=await c.event(x.sourceId,'sku');
  U(d(x.quantity).gt(0)&&d(x.value).gt(0),'Enter positive shop stock and cost');
  return {data:stored(x),sourceId:sku.id,document:'SKU-RECEIVE:'+x.reference,lines:pair(A.retail,A.grni,x.value,sku.id)};
};
const bill: Handler<'bill'> = async(c,x)=>{
  await c.event(x.supplierId,'supplier');
  U(d(x.amount).gt(0),'Enter a positive amount');
  const previous=x.utility;
  const calculated=previous?d(previous.current).minus(previous.previous).times(previous.multiplier):null;
  U(!previous||previous.varianceReason||(calculated?.eq(previous.billed)&&calculated.gte(0)),'Explain the billed consumption difference');
  U(!/^[12]\d{3}.*(payable|inventory|receivable)/i.test(x.category),'Use a named expense category');
  const account=x.utility?A.utility:'6600 '+x.category;
  return {data:stored({...x,calculated}),sourceId:x.supplierId,document:'BILL:'+x.supplierId+':'+x.reference,lines:pair(account,A.payable,x.amount,undefined,x.supplierId)};
};
const payment: Handler<'payment'> = async(c,x)=>{
  const entry=await c.tx.event.findFirstOrThrow({where:{id:x.sourceId,outletId:c.outletId,kind:{in:['invoice','bill','wage']}},include:{followups:true}});
  const data=dataOf<{supplierId?:string;employeeId?:string;amount:string}>(entry);
  U(d(x.amount).gt(0)&&allocationBalance(data.amount,entry.followups).gte(x.amount),'Payment exceeds the open obligation');
  return {data:stored(x),sourceId:entry.id,document:'PAYMENT:'+x.reference,
    lines:pair(entry.kind==='wage'?A.wage:A.payable,A.bank,x.amount,data.supplierId??data.employeeId)};
};
const employee: Handler<'employee'> = async(_c,x)=>({data:stored(x),document:'EMPLOYEE:'+x.reference});
const attendance: Handler<'attendance'> = async(c,x)=>{
  await c.event(x.employeeId,'employee');
  return {data:stored(x),sourceId:x.employeeId,document:'ATTENDANCE:'+x.employeeId+':'+x.month};
};
const wage: Handler<'wage'> = async(c,x)=>{
  const attendance=await c.event(x.attendanceId,'attendance');
  const data=dataOf<{employeeId:string;month:string}>(attendance);
  U(data.employeeId===x.employeeId && c.day.slice(0,7)===data.month,'Use approved attendance for this employee and posting month');
  U(x.rule!=='Needs setup','Approve the wage rules before posting');
  const p=payroll(x.gross,x.employee,x.recovery,x.reimbursement,x.employer);
  return {data:stored({...x,amount:p.net,cost:p.cost,month:data.month}),sourceId:x.attendanceId,document:'PAYROLL:'+x.employeeId+':'+data.month,
    lines:[line(A.wages,x.gross,'D'),line(A.contributions,x.employer,'D'),line(A.reimbursement,x.reimbursement,'D'),
      line(A.wage,p.net,'C',x.employeeId),line(A.statutory,x.employee,'C'),line(A.employer,x.employer,'C'),line(A.employeeAdvance,x.recovery,'C',x.employeeId)]};
};
const compliance: Handler<'compliance'> = async(_c,x)=>({data:stored(x)});
const maintenance: Handler<'maintenance'> = async(c,x)=>{
  if (x.tankId) {
    await c.tank(x.tankId);
    if (x.status==='HOLD'||x.status==='RELEASE') await c.tx.tank.update({where:{id:x.tankId},data:{held:x.status==='HOLD'}});
  }
  return {data:stored(x)};
};
const businessClose: Handler<'businessClose'> = async(c,x)=>{
  const shifts=await c.tx.shift.findMany({where:{outletId:c.outletId,businessDate:dateOnly(x.date)},include:{events:{include:{followups:true}}}});
  U(shifts.length&&shifts.every(s=>s.closed&&s.closed<=c.happened&&s.events.some(e=>e.kind==='shiftClose'&&e.followups.some(f=>f.kind==='shiftReview'&&f.happened<=c.happened))),'Close and review all shifts first');
  return {data:stored(x),document:'DAY-CLOSE:'+x.date};
};
const periodLock: Handler<'periodLock'> = async(c,x)=>{
  const first=dateOnly(x.month+'-01'), end=new Date(first);
  end.setUTCMonth(end.getUTCMonth()+1);
  U(end<=new Date(),'Only completed calendar months can be locked');
  const period=await c.tx.period.findUnique({where:{outletId_month:{outletId:c.outletId,month:x.month}}});
  U(!period?.locked,'Period already locked');
  const shifts=await c.tx.shift.findMany({where:{outletId:c.outletId,businessDate:{gte:first,lt:end}},include:{events:{include:{followups:true}}}});
  const days=await c.tx.event.findMany({where:{outletId:c.outletId,kind:'businessClose',businessDate:{gte:first,lt:end}}});
  const closedDays=new Set(days.map(e=>e.businessDate.toISOString()));
  U(shifts.every(s=>s.closed&&closedDays.has(s.businessDate.toISOString())),'Close all trading days before locking the month');
  const openIssue=await c.tx.event.count({where:{outletId:c.outletId,kind:'issue',businessDate:{gte:first,lt:end},followups:{none:{kind:'issueResolve'}}}});
  U(!openIssue,'Resolve outstanding issues before locking');
  await c.tx.period.upsert({where:{outletId_month:{outletId:c.outletId,month:x.month}},
    update:{locked:new Date(),reviewer:c.actor.id},create:{outletId:c.outletId,month:x.month,locked:new Date(),reviewer:c.actor.id}});
  return {data:stored(x)};
};
const periodReopen: Handler<'periodReopen'> = async(c,x)=>{
  const period=await c.tx.period.findUnique({where:{outletId_month:{outletId:c.outletId,month:x.month}}});
  U(period?.locked,'This period is open');
  await c.tx.period.update({where:{outletId_month:{outletId:c.outletId,month:x.month}},data:{locked:null,reviewer:null}});
  return {data:stored(x)};
};
const journal: Handler<'journal'> = async(_c,x)=>{
  U(x.lines.length>=2&&x.lines.every(l=>d(l.debit).gt(0)!==d(l.credit).gt(0)),'Enter a single debit or credit per line');
  U(!x.lines.some(l=>[A.inventory,A.retail,A.drawer].some(a=>a===l.account)),'Use source workflows for stock and drawer control accounts');
  return {data:stored(x),document:'JOURNAL:'+x.reference,lines:x.lines};
};
const refund: Handler<'refund'> = async(c,x)=>{
  const sale=await c.event(x.sourceId,'sale');
  if (sale.shiftId) await c.shift(sale.shiftId);
  const other=await c.tx.event.findMany({where:{outletId:c.outletId,kind:'settlement'}});
  U(!other.some(e=>dataOf<{matches:{saleId:string}[]}>(e).matches.some(m=>m.saleId===sale.id)),'Use a bank adjustment for a settled tender');
  const journal=sale.journal.filter(l=>![A.cogs,A.inventory,A.retailCogs,A.retail].includes(l.account as never));
  for (const j of journal.filter(l=>l.account===A.drawer||l.account===A.receivable))
    U((await c.balance(j.account,j.party??undefined)).gte(j.debit.toString()),'Refund exceeds the remaining cash or receivable balance');
  return {data:stored(x),sourceId:sale.id,shiftId:sale.shiftId??undefined,document:'REFUND:'+sale.id,
    lines:journal.map(l=>({account:l.account,party:l.party??undefined,debit:l.credit.toString(),credit:l.debit.toString()}))};
};
const reverse: Handler<'reverse'> = async(c,x)=>{
  const original=await c.event(x.sourceId,'journal');
  return {data:stored(x),sourceId:original.id,document:'REVERSAL:'+original.id,
    lines:original.journal.map(l=>({account:l.account,party:l.party??undefined,debit:l.credit.toString(),credit:l.debit.toString()}))};
};
export const finances={cash,supplier,advance,invoice,allocate,settlement,fleet,collection,sku,skuReceive,bill,payment,employee,attendance,wage,compliance,maintenance,businessClose,periodLock,periodReopen,journal,refund,reverse};
