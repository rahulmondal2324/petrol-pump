import { createHash } from 'node:crypto';
import { passwordHash } from './password.ts';
import { A, U, dataOf, line, pair, stored, tenderAccount, type Ctx, type EventData, type Handler } from './posting.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import { billable, d, dateOnly, expectedDrawer, interpolate, issueCost, localPeriod, meter, money, publicWindow, sum } from './calc.ts';

type Opening = { float: string; meters: { nozzleId: string; open: string; attendant: string }[] };
export async function activePrice(c: Ctx, productId: string, at: Date) {
  return c.tx.price.findFirst({
    where: { outletId: c.outletId, productId, effective: { lte: at }, OR: [{ until: null }, { until: { gt: at } }] },
  });
}
const eventMovement = (tank: { id: string; basis: string }, type: string, qty: string, value: string) => ({
  tankId: tank.id, basis: tank.basis, type, litres: qty, value,
});
const outlet: Handler<'outlet'> = async (c, x) => {
  const { authorisedBrand, details, ...fields } = x;
  for(const k of ['leadHours','safetyLitres'])if(details[k])
    U(/^\d{1,6}(?:\.\d{1,3})?$/.test(details[k]),'Enter a non-negative numeric value for '+k);
  U(!c.outlet.active || x.cutoff === c.outlet.cutoff, 'Cutoff changes require a separately planned transition');
  await c.tx.outlet.update({ where: { id: c.outletId }, data: { ...fields, settings: { ...details, authorisedBrand } } });
  return { data: stored(x) };
};
const staffAccount: Handler<'staffAccount'> = async (c,x)=>{
  const email=x.email.toLowerCase();
  const roles=[...new Set(x.roles.map(r=>r.role))];
  const elevated=roles.some(r=>['owner','manager','accountant','payroll','auditor'].includes(r));
  U(c.outlet.demo||!elevated||x.totp,'Privileged live users need an authenticator secret');
  const existing=await c.tx.user.findUnique({where:{email}});
  U(!existing||existing.outletId===c.outletId&&existing.id!==c.actor.id,'This account cannot be changed here');
  const credentials={name:x.name,roles,password:passwordHash(x.password),totp:x.totp??null};
  if(existing){
    await c.tx.user.update({where:{id:existing.id},data:{...credentials,lastTotp:null}});
    await c.tx.session.deleteMany({where:{userId:existing.id}});
  }else await c.tx.user.create({data:{...credentials,email,outletId:c.outletId}});
  return {data:stored({email,name:x.name,roles,hasAuthenticator:!!x.totp,change:existing?'Updated':'Created'})};
};
const equipment: Handler<'equipment'> = async (c, x) => {
  U(d(x.capacity).gte(x.usable) && d(x.usable).gt(0), 'Usable capacity must be within approved capacity');
  interpolate(x.points[0][0], x.points);
  U(d(x.points.at(-1)![1]).lte(x.capacity), 'Calibration chart exceeds capacity');
  const product = await c.tx.product.upsert({ where: { outletId_code: { outletId:c.outletId, code:x.code } },
    update:{}, create:{ outletId:c.outletId, code:x.code, name:x.name, nameBn:x.nameBn, unit:'L', fuel:true } });
  const tank = await c.tx.tank.upsert({ where:{ outletId_label:{ outletId:c.outletId,label:x.tank } }, update:{},
    create:{ outletId:c.outletId, productId:product.id, label:x.tank, capacity:x.capacity, usable:x.usable, basis:x.basis } });
  U(tank.productId === product.id && tank.basis === x.basis, 'Existing tank grade or basis differs');
  await c.tx.chart.upsert({ where:{ tankId_version:{ tankId:tank.id,version:x.chartVersion } }, update:{},
    create:{ tankId:tank.id,version:x.chartVersion,points:x.points,effective:c.happened } });
  const dispenser = await c.tx.dispenser.upsert({ where:{ outletId_label:{outletId:c.outletId,label:x.dispenser} }, update:{},
    create:{outletId:c.outletId,label:x.dispenser} });
  const previous = await c.tx.nozzle.findFirst({ where:{dispenserId:dispenser.id,label:x.nozzle,retired:null} });
  if (previous) {
    U(c.happened > previous.effective && !(await c.tx.shift.count({ where:{outletId:c.outletId,closed:null} })), 'Close active shifts before replacing equipment');
    await c.tx.nozzle.update({where:{id:previous.id},data:{retired:c.happened}});
  }
  const nozzle = await c.tx.nozzle.create({ data:{dispenserId:dispenser.id,tankId:tank.id,label:x.nozzle,digits:x.digits,effective:c.happened,verifiedUntil:dateOnly(x.verifiedUntil)} });
  return { data: stored({ ...x, tankId:tank.id,nozzleId:nozzle.id }) };
};
const opening: Handler<'opening'> = async (c,x) => {
  U(!c.outlet.active, 'Outlet already activated');
  const movements = [];
  U(new Set(x.entries.map(e=>e.tankId)).size === x.entries.length, 'Duplicate tank');
  for (const entry of x.entries) {
    const tank = await c.tank(entry.tankId);
    U(d(entry.litres).lte(tank.usable.toString()) && (d(entry.litres).gt(0) || d(entry.value).isZero()), 'Opening stock exceeds capacity or has value without quantity');
    movements.push(eventMovement(tank,'OPENING',entry.litres,entry.value));
  }
  const debits = [line(A.inventory,sum(x.entries.map(e=>e.value)),'D'),line(A.safe,x.cash,'D'),line(A.bank,x.bank,'D'),
    line(A.advance,x.advance,'D'),line(A.receivable,x.receivable,'D'),line(A.payable,x.payable,'C')];
  const equity = sum(debits.map(e=>e.debit)).minus(sum(debits.map(e=>e.credit)));
  await c.tx.outlet.update({where:{id:c.outletId},data:{active:true}});
  return {data:stored(x),movements,lines:[...debits,line(A.equity,equity,'C')]};
};
const price: Handler<'price'> = async (c,x) => {
  for (const row of [...x.rows].sort((a,b)=>a.effective.getTime()-b.effective.getTime())) {
    U(row.outletCode === c.outlet.dealerCode && d(row.rate).gt(0), 'Invalid dealer code or rate');
    await c.tx.product.findFirstOrThrow({where:{id:row.productId,outletId:c.outletId,unit:'L',fuel:true}});
    const duplicate = await c.tx.price.findUnique({where:{outletId_productId_effective:{outletId:c.outletId,productId:row.productId,effective:row.effective}}});
    if (duplicate) {
      U(duplicate.rate.eq(row.rate) && duplicate.provider === row.provider && duplicate.reference === row.reference && duplicate.evidence === row.evidence, 'Conflicting advice for this effective time');
      continue;
    }
    const earlier = await activePrice(c,row.productId,row.effective);
    U(!earlier || x.confirmUnusual || d(row.rate).minus(earlier.rate.toString()).abs().lte(10), 'Confirm changes larger than ₹10/L');
    const later = await c.tx.price.findFirst({where:{outletId:c.outletId,productId:row.productId,effective:{gt:row.effective}},orderBy:{effective:'asc'}});
    const affected = await c.tx.saleLine.count({where:{productId:row.productId,event:{outletId:c.outletId,happened:{gte:row.effective,lt:later?.effective}}}});
    U(!affected, 'Late advice affects posted sales. Record a reconciliation and approved adjustment.');
    if (!x.approve) continue;
    if (earlier) await c.tx.price.update({where:{id:earlier.id},data:{until:row.effective}});
    await c.tx.price.create({data:{outletId:c.outletId,productId:row.productId,effective:row.effective,until:later?.effective,
      rate:row.rate,reference:row.reference,evidence:row.evidence,provider:row.provider,verified:new Date(),approvedBy:c.actor.id,
      checksum:createHash('sha256').update(JSON.stringify(row)).digest('hex')}});
  }
  return x.approve ? {data:stored(x)} : null;
};
const indent: Handler<'indent'> = async (c,x) => {
  await c.tx.product.findFirstOrThrow({where:{id:x.productId,outletId:c.outletId,fuel:true}});
  U(d(x.quantity).gt(0), 'Enter a positive quantity');
  return {data:stored(x),document:'INDENT:'+x.reference};
};
const indentApprove: Handler<'indentApprove'> = async (c,x) => {
  const order = await c.event(x.sourceId,'indent');
  U(!order.followups.some(e=>e.kind==='indentApprove'),'Indent already approved');
  return {data:stored(x),sourceId:x.sourceId,document:'OMC-ORDER:'+x.reference};
};
const delivery: Handler<'delivery'> = async (c,x) => {
  if (x.indentId) {
    const order = await c.event(x.indentId,'indent');
    U(order.followups.some(e=>e.kind==='indentApprove'),'Approve the indent first');
  }
  const movements: NonNullable<EventData['movements']> = [];
  const lines = [];
  let discrepancy = false;
  const currentByTank = new Map<string, ReturnType<typeof d>>();
  for (const entry of x.lines) {
    const tank = await c.tank(entry.tankId);
    if (x.indentId) {
      const order = await c.event(x.indentId,'indent');
      U(dataOf<{productId:string}>(order).productId === tank.productId,'Delivery grade does not match indent');
    }
    U(tank.basis === entry.basis && d(entry.accepted).lte(entry.received), 'Compare quantities using the same basis and check accepted litres');
    discrepancy ||= !d(entry.accepted).eq(entry.invoiced) || !d(entry.dispatched).eq(entry.received);
    if (x.status === 'HELD') {
      await c.tx.tank.update({where:{id:tank.id},data:{held:true}});
      continue;
    }
    U(!tank.held && d(entry.accepted).gt(0) && d(entry.value).gt(0),'Release requires approved usable tank and positive quantity and landed cost');
    const current = currentByTank.get(tank.id) ?? (await c.stock(tank.id)).quantity;
    U(current.plus(entry.accepted).lte(tank.usable.toString()),'Delivery exceeds usable tank capacity');
    currentByTank.set(tank.id,current.plus(entry.accepted));
    movements.push(eventMovement(tank,'DELIVERY',entry.accepted,entry.value));
    lines.push(...pair(A.inventory,A.grni,entry.value));
  }
  return {data:stored({...x,discrepancy}),sourceId:x.indentId,document:'DELIVERY:'+x.reference,movements,lines};
};
const dip: Handler<'dip'> = async (c,x) => {
  const tank = await c.tank(x.tankId);
  const chart = await c.tx.chart.findFirst({where:{tankId:tank.id,effective:{lte:c.happened}},orderBy:{effective:'desc'}});
  U(chart,'An approved calibration chart is required');
  U(d(x.water).lte(x.depth),'Water depth exceeds total depth');
  const physical = interpolate(x.depth,chart.points as [string,string][]).minus(interpolate(x.water,chart.points as [string,string][]));
  const book = (await c.stock(tank.id,c.happened)).quantity;
  const variance = tank.basis === 'AMBIENT' ? physical.minus(book) : null;
  return {data:stored({...x,chart:chart.id,chartVersion:chart.version,physicalAmbient:physical,book,variance,percentOfBook:variance && book.gt(0)?variance.times(100).div(book).toFixed(3):null})};
};
const transfer: Handler<'transfer'> = async (c,x) => {
  const from = await c.tank(x.from), to = await c.tank(x.to);
  U(from.id !== to.id && from.productId === to.productId && from.basis === to.basis && !from.held && !to.held && d(x.quantity).gt(0),'Use distinct released tanks of the same grade and measurement basis');
  const stock = await c.stock(from.id), destination = await c.stock(to.id);
  U(destination.quantity.plus(x.quantity).lte(to.usable.toString()),'Transfer exceeds receiving capacity');
  const value = issueCost(stock.quantity,stock.value,x.quantity);
  return {data:stored(x),movements:[eventMovement(from,'TRANSFER_OUT',d(x.quantity).neg().toString(),value.neg().toString()),eventMovement(to,'TRANSFER_IN',x.quantity,value.toString())]};
};
const shiftOpen: Handler<'shiftOpen'> = async (c,x) => {
  U(new Set(x.meters.map(m=>m.nozzleId)).size===x.meters.length,'Duplicate nozzle');
  const openShifts = await c.tx.shift.findMany({where:{outletId:c.outletId,closed:null}});
  const assigned = new Set(openShifts.flatMap(s=>(s.opening as Opening).meters.map(m=>m.nozzleId)));
  for (const m of x.meters) {
    const nozzle = await c.nozzle(m.nozzleId);
    U(!assigned.has(nozzle.id) && !nozzle.retired && !nozzle.tank.held && nozzle.effective <= c.happened,'Nozzle is assigned or unavailable');
    U(nozzle.verifiedUntil && nozzle.verifiedUntil >= c.businessDate,'Nozzle verification must be reviewed');
    meter(m.open,m.open,nozzle.digits);
  }
  const shift = await c.tx.shift.create({data:{outletId:c.outletId,businessDate:c.businessDate,opened:c.happened,label:x.label,supervisor:x.supervisor,opening:stored(x)}});
  U((await c.balance(A.safe)).gte(x.float),'Safe balance cannot fund the opening float');
  return {data:stored(x),shiftId:shift.id,lines:pair(A.drawer,A.safe,x.float,shift.id)};
};
const boundary: Handler<'boundary'> = async (c,x) => {
  const shift = await c.shift(x.shiftId);
  const nozzle = await c.nozzle(x.nozzleId);
  U((shift.opening as Opening).meters.some(m=>m.nozzleId===x.nozzleId),'Nozzle is not assigned to this shift');
  meter(x.reading,x.reading,nozzle.digits);
  return {data:stored(x),shiftId:x.shiftId,document:'BOUNDARY:'+x.shiftId+':'+x.nozzleId+':'+c.happened.toISOString()};
};
const observation: Handler<'observation'> = async (c,x) => {
  const shift = await c.shift(x.shiftId);
  const nozzle = await c.nozzle(x.nozzleId);
  U((shift.opening as Opening).meters.some(m=>m.nozzleId===x.nozzleId),'Nozzle is not assigned to this shift');
  const p = await activePrice(c,nozzle.tank.productId,c.happened);
  const mismatch = !p || p.effective < publicWindow(c.happened,c.outlet.priceCutoff) || !p.rate.eq(x.observedRate);
  return {data:stored({...x,mismatch,priceId:p?.id}),shiftId:x.shiftId};
};
const observationResolve: Handler<'observationResolve'> = async(c,x)=>{
  const e=await c.event(x.sourceId,'observation');
  return {data:stored(x),sourceId:e.id,shiftId:e.shiftId??undefined,document:'RESOLVE:'+e.id};
};
const sale: Handler<'sale'> = async (c,x) => {
  const shift = await c.shift(x.shiftId);
  U(x.mode!=='RESIDUAL'||(c.actor.roles.some(r=>r==='owner'||r==='manager')&&x.lines.every(l=>l.nozzleId&&l.at)),
    'A manager must post manual residuals using evidenced nozzle and segment times');
  const sales: NonNullable<EventData['sales']> = [], movements: NonNullable<EventData['movements']> = [];
  const lines = [];
  const working = new Map<string, { quantity: ReturnType<typeof d>; value: ReturnType<typeof d> }>();
  for (const entry of x.lines) {
    if (entry.skuId) {
      U(entry.quantity && d(entry.quantity).gt(0),'Shop items require a positive quantity');
      const sku = await c.event(entry.skuId,'sku');
      const registration = dataOf<{ productId:string;quantity:string;value:string;rate:string;taxRate:string }>(sku);
      const previous = sku.followups.filter(e=>e.kind==='skuReceive').map(e=>dataOf<{quantity:string;value:string}>(e));
      const sold = await c.tx.saleLine.aggregate({where:{productId:registration.productId},_sum:{quantity:true}});
      const stock = working.get(sku.id) ?? {
        quantity:d(registration.quantity).plus(sum(previous.map(p=>p.quantity))).minus(sold._sum.quantity?.toString()??0),
        value:await c.balance(A.retail,sku.id),
      };
      const cost = issueCost(stock.quantity,stock.value,entry.quantity);
      const total = money(d(entry.quantity).times(registration.rate));
      const tax = money(total.times(registration.taxRate).div(d(100).plus(registration.taxRate)));
      sales.push({productId:registration.productId,quantity:entry.quantity,rate:registration.rate,total:total.toString()});
      lines.push(line(A.retailSales,total.minus(tax),'C'),line(A.tax,tax,'C',sku.id),...pair(A.retailCogs,A.retail,cost,undefined,sku.id));
      working.set(sku.id,{quantity:stock.quantity.minus(entry.quantity),value:stock.value.minus(cost)});
      continue;
    }
    const nozzle = await c.nozzle(entry.nozzleId!);
    const at = entry.at ?? c.happened;
    U(localPeriod(at,c.outlet.cutoff)===c.day,'Use separate receipts across the business-day cutoff');
    U(at>=shift.opened && at<=c.happened && at>=nozzle.effective && (!nozzle.retired || at<nozzle.retired) &&
      !nozzle.tank.held && (shift.opening as Opening).meters.some(m=>m.nozzleId===nozzle.id),'Nozzle is unavailable in this shift');
    U(nozzle.tank.basis==='AMBIENT','Approved conversion is required before issuing ambient metered litres from this tank');
    const price = await activePrice(c,nozzle.tank.productId,at);
    U(price && price.effective>=publicWindow(at,c.outlet.priceCutoff),'Price has not been verified for the sale time. Record an observation.');
    const rate = d(price.rate.toString());
    const quantity = entry.quantity ? d(entry.quantity) : d(entry.amount!).div(rate).toDecimalPlaces(3);
    const total = money(quantity.times(rate));
    U(quantity.gt(0) && total.gt(0) && (!entry.amount || total.eq(entry.amount)),'Enter the dispenser litres when the requested rupees cannot be represented exactly');
    const stock = working.get(nozzle.tankId) ?? await c.stock(nozzle.tankId);
    const cost = issueCost(stock.quantity,stock.value,quantity);
    working.set(nozzle.tankId,{quantity:stock.quantity.minus(quantity),value:stock.value.minus(cost)});
    sales.push({productId:nozzle.tank.productId,nozzleId:nozzle.id,priceId:price.id,quantity:quantity.toString(),rate:rate.toString(),total:total.toString()});
    movements.push(eventMovement(nozzle.tank,'SALE',quantity.neg().toString(),cost.neg().toString()));
    lines.push(line(A.sales,total,'C'),...pair(A.cogs,A.inventory,cost));
  }
  U(x.tenders.every(t=>d(t.amount).gt(0)) && sum(x.tenders.map(t=>t.amount)).eq(sum(sales.map(s=>s.total as string))),'Tender total must equal the receipt');
  const credit = sum(x.tenders.filter(t=>t.method==='CREDIT').map(t=>t.amount));
  if (credit.gt(0)) {
    U(x.customerId,'Select an approved fleet customer');
    const fleet = await c.event(x.customerId,'fleet');
    const balance = await c.balance(A.receivable,fleet.id);
    U(balance.plus(credit).lte(dataOf<{limit:string}>(fleet).limit) ||
      (c.actor.roles.some(r=>r==='owner'||r==='manager') && x.authorisation),'Fleet credit limit exceeded');
  }
  for (const t of x.tenders) {
    if (!['CASH','CREDIT'].includes(t.method)) U(t.reference,'Enter tender reference');
    lines.push(line(tenderAccount(t.method),t.amount,'D',t.method==='CASH'?shift.id:t.method==='CREDIT'?x.customerId:t.method));
  }
  const outlet = await c.tx.outlet.update({where:{id:c.outletId},data:{sequence:{increment:1}}});
  return {data:stored(x),document:'R-'+String(outlet.sequence).padStart(8,'0'),shiftId:x.shiftId,lines,movements,sales,tenders:x.tenders};
};
const shiftClose: Handler<'shiftClose'> = async (c,x) => {
  const shift = await c.shift(x.shiftId);
  const opening = shift.opening as Opening;
  U(x.meters.length===opening.meters.length && new Set(x.meters.map(m=>m.nozzleId)).size===x.meters.length,'Enter every assigned nozzle once');
  const events = await c.tx.event.findMany({where:{outletId:c.outletId,shiftId:shift.id},include:{saleLines:true,followups:true}});
  U(!events.some(e=>e.kind==='issue'&&!e.followups.some(f=>f.kind==='issueResolve') ||
    e.kind==='observation'&&dataOf<{mismatch:boolean}>(e).mismatch&&!e.followups.some(f=>f.kind==='observationResolve')),'Resolve open shift issues and price observations');
  U(!events.some(e=>e.happened > c.happened),'Close time predates a recorded entry');
  const movements: NonNullable<EventData['movements']> = [], lines = [], controls = [];
  const working = new Map<string,{quantity:ReturnType<typeof d>;value:ReturnType<typeof d>}>();
  for (const m of x.meters) {
    const first = opening.meters.find(o=>o.nozzleId===m.nozzleId);
    U(first,'Nozzle is not assigned');
    const nozzle = await c.nozzle(m.nozzleId);
    const gross = meter(first.open,m.close,nozzle.digits,m.change);
    const soldLines = events.flatMap(e=>e.saleLines.filter(s=>s.nozzleId===m.nozzleId));
    const sold = sum(soldLines.map(s=>s.quantity.toString()));
    const expected = billable(gross,m.test,m.own);
    U(d(m.returned).lte(m.test) && (d(m.test).plus(m.own).isZero() || m.evidence),'Record test disposition and own-use evidence');
    const changes = await c.tx.price.findMany({where:{outletId:c.outletId,productId:nozzle.tank.productId,effective:{gt:shift.opened,lte:c.happened}},orderBy:{effective:'asc'}});
    if(changes.length){
      U(!m.change,'A meter change combined with a price change requires separately reviewed segments');
      const initial = await activePrice(c,nozzle.tank.productId,shift.opened);
      let previous={reading:first.open,nonSale:'0',priceId:initial?.id};
      const segments=[...changes.map(p=>{
        const evidence=events.find(e=>e.kind==='boundary' && e.happened.getTime()===p.effective.getTime() && dataOf<{nozzleId:string}>(e).nozzleId===m.nozzleId);
        U(evidence,'Record a totaliser reading at each price boundary before final close');
        return {...dataOf<{reading:string;nonSale:string}>(evidence),priceId:p.id};
      }),{reading:m.close,nonSale:d(m.test).plus(m.own).toString(),priceId:undefined}];
      for(const segment of segments){
        const nonSale=d(segment.nonSale).minus(previous.nonSale);
        U(nonSale.gte(0),'Boundary non-sale litres must be cumulative');
        const expected=billable(meter(previous.reading,segment.reading,nozzle.digits),nonSale,0);
        const actual=sum(soldLines.filter(s=>s.priceId===previous.priceId).map(s=>s.quantity.toString()));
        U(expected.eq(actual),'The evidenced price segment and posted sales differ on '+nozzle.label);
        previous=segment;
      }
    }
    U(sold.eq(expected),'Billable litres differ from posted sales on '+nozzle.label+'. Post any evidenced residual as a sale.');
    const retained = d(m.test).minus(m.returned);
    const stock = working.get(nozzle.tankId) ?? await c.stock(nozzle.tankId);
    for (const [type, qty, account] of [['OWN_USE',d(m.own),A.own],['TEST_RETAINED',retained,A.test]] as const) {
      if (qty.isZero()) continue;
      U(nozzle.tank.basis==='AMBIENT','Measurement bases are incompatible');
      const cost=issueCost(stock.quantity,stock.value,qty);
      stock.quantity=stock.quantity.minus(qty); stock.value=stock.value.minus(cost);
      movements.push(eventMovement(nozzle.tank,type,qty.neg().toString(),cost.neg().toString()));
      lines.push(...pair(account,A.inventory,cost));
    }
    if (d(m.returned).gt(0)) movements.push(eventMovement(nozzle.tank,'TEST_ISSUE',d(m.returned).neg().toString(),'0'),eventMovement(nozzle.tank,'TEST_RETURN',m.returned,'0'));
    working.set(nozzle.tankId,stock);
    controls.push({nozzle:nozzle.label,gross,expected,sold,attendant:first.attendant});
  }
  const drawer = expectedDrawer('0',[(await c.balance(A.drawer,shift.id))],[]);
  const counted = sum(x.denominations.map(v=>d(v.value).times(v.count)));
  await c.tx.shift.update({where:{id:shift.id},data:{closed:c.happened}});
  return {data:stored({...x,controls,drawer,counted,variance:counted.minus(drawer)}),shiftId:x.shiftId,movements,lines};
};
const shiftReview: Handler<'shiftReview'> = async(c,x)=>{
  const close=await c.event(x.sourceId,'shiftClose');
  U(c.outlet.demo || close.userId!==c.actor.id,'A different reviewer must approve this handover');
  return {data:stored(x),shiftId:close.shiftId!,sourceId:close.id,document:'REVIEW:'+close.id};
};
const issue: Handler<'issue'> = async (c,x) => {
  if (x.shiftId) await c.shift(x.shiftId);
  return {data:stored(x),shiftId:x.shiftId};
};
const issueResolve: Handler<'issueResolve'> = async (c,x) => {
  const issue=await c.event(x.sourceId,'issue');
  return {data:stored(x),shiftId:issue.shiftId??undefined,sourceId:issue.id,document:'RESOLVE:'+issue.id};
};
export const operations = {outlet,equipment,opening,staffAccount,price,indent,indentApprove,delivery,dip,transfer,shiftOpen,shiftClose,shiftReview,boundary,observation,observationResolve,sale,issue,issueResolve};
