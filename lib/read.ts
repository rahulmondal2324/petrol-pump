import { database } from './db.ts';
import { allowed } from './auth.ts';
import { A, states } from './posting.ts';
import { d, dateOnly, localPeriod, publicWindow, sum } from './calc.ts';
import { forms, type Option } from './forms.ts';
import type { Kind } from './input.ts';

export type Viewer={id:string;outletId:string;roles:string[];outlet:{cutoff:number;priceCutoff:number;name:string;demo:boolean;active:boolean}};
const restricted=['employee','attendance','wage'];
export const canSee=(viewer:Viewer,kind:string)=>{
  if(restricted.includes(kind))return allowed(viewer.roles,'payroll');
  if(!Object.hasOwn(states,kind))return false;
  return allowed(viewer.roles,'reports')||allowed(viewer.roles,states[kind as Kind])||
    (['sale','shiftOpen','shiftClose','delivery','issue'].includes(kind)&&allowed(viewer.roles,'shift'));
};
export const kindLabel=(kind:string)=>forms[kind as Kind]?.title??kind;
export const when=(date:Date)=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(date);
export const shortDate=(date:Date)=>date.toISOString().slice(0,10);
export function fiscal(date:string){
  const year=Number(date.slice(0,4))-(Number(date.slice(5,7))<4?1:0);
  return year+'–'+String(year+1).slice(-2);
}
export async function sources(viewer:Viewer){
  const db=database(),outletId=viewer.outletId;
  const kinds=['indent','shiftClose','observation','sale','supplier','delivery','invoice','fleet','sku','bill','employee','attendance','wage','journal','issue','cash'];
  const enabled=kinds.filter(k=>!restricted.includes(k)||allowed(viewer.roles,'payroll'));
  const [tanks,nozzles,products,shifts,events]=await Promise.all([
    db.tank.findMany({where:{outletId},orderBy:{label:'asc'}}),
    db.nozzle.findMany({where:{dispenser:{outletId},retired:null},include:{tank:true,dispenser:true},orderBy:{label:'asc'}}),
    db.product.findMany({where:{outletId,fuel:true},orderBy:{code:'asc'}}),
    db.shift.findMany({where:{outletId},orderBy:{opened:'desc'},take:100}),
    db.event.findMany({where:{outletId,kind:{in:enabled}},select:{id:true,data:true,kind:true,document:true,businessDate:true},orderBy:{created:'desc'},take:1000}),
  ]);
  const list:Record<string,Option[]>={
    tanks:tanks.map(t=>({value:t.id,label:t.label+' · '+t.basis})),
    nozzles:nozzles.map(n=>({value:n.id,label:n.dispenser.label+' / '+n.label+' · '+n.tank.label})),
    products:products.map(p=>({value:p.id,label:p.code+' · '+p.name})),
    shifts:shifts.map(s=>({value:s.id,label:s.label+' · '+shortDate(s.businessDate)})),
    openShifts:shifts.filter(s=>!s.closed).map(s=>({value:s.id,label:s.label+' · '+shortDate(s.businessDate)})),
    obligations:[],
  };
  for(const e of events){
    const info=e.data as {name?:string;reference?:string;direction?:string};
    if (!canSee(viewer,e.kind) && !['fleet','sku','supplier','indent'].includes(e.kind)) continue;
    const item={value:e.id,label:(info.name??e.document??info.reference??e.id.slice(0,8))+' · '+shortDate(e.businessDate)};
    (list[e.kind]??=[]).push(item);
    if(e.kind==='cash'&&info.direction==='DROP')(list.drops??=[]).push(item);
    if(['invoice','bill','wage'].includes(e.kind))list.obligations.push(item);
  }
  return list;
}
const summaries=[
  ['sales','Daily sales register',['sale','refund']],
    ['daily-summary','Daily revenue and expense summary',[]],
    ['monthly-summary','Monthly revenue and expense summary',[]],
    ['fuel-summary','Fuel sales by grade',['sale','refund']],
    ['tender-summary','Payment method totals',['sale','refund']],
    ['expense-summary','Expense totals by account',[]],
    ['valuation','Inventory valuation as of date',[]],
  ['purchases','Purchases and claims',['indent','indentApprove','delivery','invoice','advance','allocate']],
  ['stock','Tank and retail movement',['opening','delivery','sale','dip','transfer','shiftClose','skuReceive']],
  ['cash','Cash and shift reconciliation',['shiftOpen','cash','collection','shiftClose','shiftReview']],
  ['bank','Bank and tender settlement',['settlement','cash','payment','advance']],
  ['fleet','Fleet receivables',['fleet','sale','refund','collection']],
  ['supplier','Supplier ledger',['supplier','invoice','advance','allocate','bill','payment']],
  ['power','Utility bills',['bill','payment']],
  ['prices','Price history',['price','observation','observationResolve','boundary']],
  ['daybook','Day book',[]],
  ['trial','Trial balance',[]],
  ['pnl','Profit and loss',[]],
  ['balance','Balance sheet',[]],
  ['flow','Cash flow',[]],
] as const;
export const reports=summaries;
const dateRE=/^\d{4}-\d{2}-\d{2}$/;
const validDate=(value:string|undefined)=>value&&dateRE.test(value)&&Number.isFinite(dateOnly(value).getTime());
export async function report(viewer:Viewer, params:Record<string,string|undefined>){
  const db=database(), today=localPeriod(new Date(),viewer.outlet.cutoff);
  const from=validDate(params.from)?params.from!:today.slice(0,8)+'01';
  const to=validDate(params.to)?params.to!:today;
  const choice=summaries.find(s=>s[0]===params.report)??summaries[0];
    const grouped=['daily-summary','monthly-summary','fuel-summary','tender-summary','expense-summary','valuation'].includes(choice[0]);
    const accounting=['trial','pnl','balance','flow'].includes(choice[0]);
    const allJournal=['daily-summary','monthly-summary','expense-summary','valuation'].includes(choice[0])||accounting;
    const scope=['balance','valuation'].includes(choice[0])?{lte:dateOnly(to)}:{gte:dateOnly(from),lte:dateOnly(to)};
  const events=await db.event.findMany({where:{
    outletId:viewer.outletId,businessDate:scope,shiftId:allJournal?undefined:params.shift||undefined,
    kind:allJournal?undefined:choice[2].length?{in:[...choice[2]]}:{notIn:restricted},
    saleLines:params.grade&&!allJournal&&choice[0]!=='tender-summary'?{some:{productId:params.grade}}:undefined,
  },include:{journal:true,saleLines:{include:{product:true,nozzle:true}},movements:{include:{tank:true}},tenders:true},
  orderBy:[{businessDate:'asc'},{created:'asc'}]});
  const balances=new Map<string,{dr:ReturnType<typeof d>;cr:ReturnType<typeof d>}>();
  for(const e of events)for(const j of e.journal){
    const a=balances.get(j.account)??{dr:d(0),cr:d(0)};
    a.dr=a.dr.plus(j.debit.toString());a.cr=a.cr.plus(j.credit.toString());balances.set(j.account,a);
  }
  const journal=[...balances].sort(([a],[b])=>a.localeCompare(b)).map(([account,v])=>[account,v.dr.toFixed(2),v.cr.toFixed(2),v.dr.minus(v.cr).toFixed(2)]);
  const revenue=sum(journal.filter(r=>r[0].startsWith('4')).map(r=>d(r[3]).neg()));
  const cogs=sum(journal.filter(r=>r[0].startsWith('5')).map(r=>r[3]));
  const expenses=sum(journal.filter(r=>r[0].startsWith('6')).map(r=>r[3]));
  const trading=sum(journal.filter(r=>[A.sales,A.retailSales].includes(r[0] as never)).map(r=>d(r[3]).neg()));
  const net=revenue.minus(cogs).minus(expenses);
  if(grouped){
    let headings:string[]=[],rows:string[][]=[];
    if(choice[0]==='daily-summary'||choice[0]==='monthly-summary'){
      headings=[choice[0]==='daily-summary'?'Business date':'Month','Recognised revenue (INR)','Cost of sales (INR)','Operating expenses (INR)','Operating result (INR)'];
      const periods=new Map<string,{revenue:ReturnType<typeof d>;cost:ReturnType<typeof d>;expenses:ReturnType<typeof d>}>();
      for(const e of events){
        const key=shortDate(e.businessDate).slice(0,choice[0]==='daily-summary'?10:7);
        for(const j of e.journal){
          if(!/^[456]/.test(j.account))continue;
          const row=periods.get(key)??{revenue:d(0),cost:d(0),expenses:d(0)};
          const debit=d(j.debit.toString()).minus(j.credit.toString());
          if(j.account.startsWith('4'))row.revenue=row.revenue.minus(debit);else if(j.account.startsWith('5'))row.cost=row.cost.plus(debit);else row.expenses=row.expenses.plus(debit);
          periods.set(key,row);
        }
      }
      rows=[...periods].map(([p,v])=>[p,v.revenue.toFixed(2),v.cost.toFixed(2),v.expenses.toFixed(2),v.revenue.minus(v.cost).minus(v.expenses).toFixed(2)]);
    }else if(choice[0]==='fuel-summary'){
      headings=['Fuel grade','Recorded quantity (L)','Gross billed total (INR)'];
      const grades=new Map<string,{quantity:ReturnType<typeof d>;total:ReturnType<typeof d>}>();
      for(const e of events)for(const l of e.saleLines.filter(l=>l.product.fuel&&(!params.grade||l.productId===params.grade))){
        const x=grades.get(l.product.name)??{quantity:d(0),total:d(0)};
        x.quantity=x.quantity.plus(l.quantity.toString());x.total=x.total.plus(l.total.toString());grades.set(l.product.name,x);
      }
      rows=[...grades].map(([g,v])=>[g,v.quantity.toFixed(3),v.total.toFixed(2)]);
    }else if(choice[0]==='tender-summary'){
      headings=['Payment method','Gross recorded tender amount (INR)'];
      const methods=new Map<string,ReturnType<typeof d>>();
      for(const e of events)for(const t of e.tenders)methods.set(t.method,(methods.get(t.method)??d(0)).plus(t.amount.toString()));
      rows=[...methods].map(([m,v])=>[m,v.toFixed(2)]);
    }else if(choice[0]==='expense-summary'){
      headings=['Expense account','Net recorded expense (INR)'];rows=journal.filter(r=>r[0].startsWith('6')).map(r=>[r[0],r[3]]);
    }else{
      headings=['Inventory account','Book value as of date (INR)'];rows=journal.filter(r=>[A.inventory,A.retail].includes(r[0] as never)).map(r=>[r[0],r[3]]);
    }
    return {choice,from,to,accounting:true,rows,detail:[],net,gross:trading.minus(cogs),headings};
  }
  const selected=choice[0]==='pnl'?journal.filter(r=>/^[456]/.test(r[0])):choice[0]==='balance'?journal.filter(r=>/^[123]/.test(r[0])):choice[0]==='flow'?journal.filter(r=>[A.bank,A.safe,A.drawer].includes(r[0] as never)):journal;
  if(choice[0]==='balance')selected.push(['Current and retained earnings','', '',net.neg().toFixed(2)]);
  if(choice[0]==='trial')selected.push(['Total',sum(journal.map(j=>j[1])).toFixed(2),sum(journal.map(j=>j[2])).toFixed(2),'0.00']);
  const detail=events.filter(e=>canSee(viewer,e.kind)).map(e=>{
    const sales=e.saleLines.filter(l=>!params.grade||l.productId===params.grade);
    const litres=sum(sales.filter(l=>l.product.fuel).map(l=>l.quantity.toString()));
    const moved=sum(e.movements.map(m=>m.litres.toString()));
    const total=sum(sales.map(l=>l.total.toString()));
    const info=e.data as {reference?:string;variance?:string;discrepancy?:boolean;counted?:string;drawer?:string};
    const summary=[...new Set(sales.map(l=>l.product.code+(l.nozzle?' / '+l.nozzle.label:'')))].join(', ')||
      (info.discrepancy?'Delivery discrepancy':info.variance!=null?'Variance '+info.variance:info.reference??'');
    return {id:e.id,cells:[shortDate(e.businessDate),e.document??e.id.slice(0,8),kindLabel(e.kind),summary,
      sales.length?litres.toFixed(3):e.movements.length?moved.toFixed(3):'',sales.length?total.toFixed(2):'',
      sum(e.journal.map(j=>j.debit.toString())).toFixed(2)]};
  });
  return {choice,from,to,accounting,rows:accounting?selected:detail.map(e=>e.cells),detail,net,gross:trading.minus(cogs),
    headings:accounting?['Account','Debit (₹)','Credit (₹)','Net debit (₹)']:['Business date','Reference','Activity','Detail','Litres','Billed (₹)','Journal debits (₹)']};
}
export async function dashboard(viewer:Viewer){
  const db=database(),now=new Date(), outletId=viewer.outletId;
  const day=localPeriod(now,viewer.outlet.cutoff), start=dateOnly(day);
  const yesterday=new Date(start.getTime()-86400_000);
  const week=new Date(start.getTime()-7*86400_000);
  const [current,history,tanks,products,shifts,ledger,held,issues,dips]=await Promise.all([
    db.event.findMany({where:{outletId,businessDate:start,kind:{in:['sale','refund','shiftClose']}},include:{saleLines:{include:{product:true}},journal:true}}),
    db.saleLine.findMany({where:{event:{outletId,businessDate:{gte:week,lt:start}},nozzleId:{not:null}},select:{productId:true,quantity:true}}),
    db.tank.findMany({where:{outletId},include:{product:true,movements:{select:{litres:true}}}}),
    db.product.findMany({where:{outletId,fuel:true},include:{prices:{where:{effective:{gte:publicWindow(now,viewer.outlet.priceCutoff),lte:now}, OR:[{until:null},{until:{gt:now}}]}}}}),
    db.shift.findMany({where:{outletId,closed:null},include:{events:{select:{id:true,kind:true}}}}),
    db.journalLine.groupBy({by:['account'],where:{event:{outletId}},_sum:{debit:true,credit:true}}),
    db.tank.count({where:{outletId,held:true}}),
    db.event.count({where:{outletId,kind:{in:['issue','observation']},OR:[{kind:'issue'},{data:{path:['mismatch'],equals:true}}],followups:{none:{kind:{in:['issueResolve','observationResolve']}}}}}),
    db.event.findMany({where:{outletId,kind:'dip'},select:{happened:true,data:true},orderBy:{happened:'desc'},take:100}),
  ]);
  const drops=await db.event.findMany({where:{outletId,kind:'cash',shift:{businessDate:yesterday},data:{path:['direction'],equals:'DROP'}},include:{followups:true}});
  const safeDrop=sum(drops.map(e=>(e.data as {amount:string}).amount));
  const banked=sum(drops.flatMap(e=>e.followups.filter(f=>f.kind==='cash').map(f=>(f.data as {amount:string}).amount)));
  const grade=products.map(p=>{
    const lines=current.flatMap(e=>e.saleLines).filter(s=>s.productId===p.id);
    const gradeTanks=tanks.filter(t=>t.productId===p.id);
    const stock=sum(gradeTanks.filter(t=>!t.held).flatMap(t=>t.movements.map(m=>m.litres.toString())));
    const recent=sum(history.filter(s=>s.productId===p.id).map(s=>s.quantity.toString()));
    const last=dips.find(e=>gradeTanks.some(t=>t.id===(e.data as {tankId:string}).tankId));
    return {code:p.code,name:p.name,litres:sum(lines.map(s=>s.quantity.toString())),sales:sum(lines.map(s=>s.total.toString())),
      stock,days:recent.gt(0)?stock.times(7).div(recent):null,priceVerified:p.prices.length>0,lastDip:last?.happened};
  });
  const balance=(account:string)=>{
    const l=ledger.find(j=>j.account===account);
    return d(l?._sum.debit?.toString()??0).minus(l?._sum.credit?.toString()??0);
  };
  const nowLines=current.flatMap(e=>e.journal);
  const todayBalance=(accounts:string[])=>sum(nowLines.filter(j=>accounts.includes(j.account)).map(j=>d(j.credit.toString()).minus(j.debit.toString())));
  const handovers=current.filter(e=>e.kind==='shiftClose').map(e=>({id:e.id,...e.data as {drawer:string;counted:string;variance:string}}));
  return {day,grade,shifts,held,issues,safeDrop,banked,tanks,handovers,digitals:balance(A.clearing),fleet:balance(A.receivable),advance:balance(A.advance),
    payable:balance(A.payable).neg(),wages:balance(A.wage).neg(),
    sales:todayBalance([A.sales,A.retailSales]), gross:todayBalance([A.sales,A.retailSales,A.cogs,A.retailCogs]),drawer:balance(A.drawer),bank:balance(A.bank)};
}
