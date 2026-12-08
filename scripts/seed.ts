import { createHash, randomBytes } from 'node:crypto';
import { database, demoMode } from '../lib/db.ts';
import { localPeriod, publicWindow } from '../lib/calc.ts';
import { passwordHash } from '../lib/password.ts';
import { post, type Actor } from '../lib/posting.ts';
import { roles } from '../lib/access.ts';
import type { Kind } from '../lib/input.ts';

const db=database();
const key=(label:string)=>'seed:'+createHash('sha256').update(label).digest('hex');
const required=(name:string,min=1)=>{
  const value=process.env[name];
  if(!value||value.length<min)throw new Error('Set '+name+' to at least '+min+' characters');
  return value;
};
const now=new Date();
try{
  if(!demoMode()){
    const email=required('OWNER_EMAIL').trim().toLowerCase(), password=required('OWNER_PASSWORD',14), raw=required('OWNER_TOTP_HEX',40);
    if(!/^[a-f0-9]+$/i.test(raw)||raw.length%2!==0)throw new Error('OWNER_TOTP_HEX must contain full hexadecimal bytes');
    if(!email.includes('@'))throw new Error('Set a valid owner email');
    if(await db.outlet.count({where:{demo:false}}))throw new Error('A live outlet already exists');
    await db.outlet.create({data:{name:'Outlet setup',address:'Needs setup',district:'Needs setup',phone:'Needs setup',hours:'Needs setup',omc:'Needs setup',
      dealerCode:'PENDING-'+randomBytes(8).toString('hex'),users:{create:{email,name:'Owner',roles:['owner'],password:passwordHash(password),totp:raw}}}});
    console.log('Live owner created. Sign in and configure the outlet.');
  }else{
    const password=required('DEMO_PASSWORD',12);
    const outlet=await db.outlet.upsert({where:{dealerCode:'DEMO-WB-01'},update:{},create:{name:'Riverbend Fuel Station',address:'Synthetic outlet, Hooghly district',
      district:'Hooghly',hours:'Open 24 hours',phone:'Demo',omc:'Synthetic OMC',dealerCode:'DEMO-WB-01',demo:true,settings:{facilities:'Petrol, diesel, air and drinking water'}}});
    for(const role of roles){
      const email=role+'@forecourt.example';
      await db.user.upsert({where:{email},update:{},create:{outletId:outlet.id,email,name:'Demo '+role,roles:[role],password:passwordHash(password)}});
    }
    const owner=await db.user.findUniqueOrThrow({where:{email:'owner@forecourt.example'}});
    const actor:Actor=owner;
    const previous=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1));
    const month=previous.toISOString().slice(0,7);
    const ts=(day:string,time:string)=>new Date(month+'-'+day+'T'+time+':00+05:30');
    const run=async(kind:Kind,label:string,raw:unknown,date:Date)=>{
      const id=(await post(actor,kind,key(month+':'+label),raw,date)).id;
      if(!id)throw new Error('Seed entry did not post: '+label);
      return db.event.findUniqueOrThrow({where:{id}});
    };
    const grade=async(code:string)=>db.product.findUniqueOrThrow({where:{outletId_code:{outletId:outlet.id,code}}});
    const tank=async(label:string)=>db.tank.findUniqueOrThrow({where:{outletId_label:{outletId:outlet.id,label}}});
    const latest=await db.event.findFirst({where:{outletId:outlet.id,kind:'wage'}});
    if(!latest){
      const expiry=new Date(now.getTime()+300*86400_000).toISOString().slice(0,10);
      for(const [code,name,nameBn,tankLabel,nozzle] of [['HSD','Diesel','ডিজেল','T-01','D1'],['HSD','Diesel','ডিজেল','T-01','D2'],['MS','Petrol','পেট্রল','T-02','P1']]){
        await run('equipment','equipment-'+nozzle,{code,name,nameBn,tank:tankLabel,dispenser:'Island 1',nozzle,capacity:'10000',usable:'9500',digits:6,basis:'AMBIENT',
          verifiedUntil:expiry,chartVersion:'DEMO-01',points:[['0','0'],['1000','10000']]},ts('01','08:00'));
      }
      const diesel=await grade('HSD'), petrol=await grade('MS'), dieselTank=await tank('T-01'), petrolTank=await tank('T-02');
      const nozzle=await db.nozzle.findFirstOrThrow({where:{tankId:dieselTank.id,label:'D1'}});
      await run('opening','opening',{entries:[{tankId:dieselTank.id,litres:'5000',value:'400000'},{tankId:petrolTank.id,litres:'3000',value:'255000'}],
        cash:'25000',bank:'400000',advance:'0',payable:'0',receivable:'0',approve:true,evidence:'Synthetic opening balances'},ts('01','08:10'));
      await run('price','prices',{rows:[
        {productId:diesel.id,outletCode:outlet.dealerCode,rate:'100',effective:ts('09','06:00').toISOString(),provider:'Synthetic dealer advice',reference:'DEMO-09-HSD',evidence:'Synthetic fixture'},
        {productId:diesel.id,outletCode:outlet.dealerCode,rate:'102',effective:ts('10','06:00').toISOString(),provider:'Synthetic dealer advice',reference:'DEMO-10-HSD',evidence:'Synthetic fixture'},
        {productId:petrol.id,outletCode:outlet.dealerCode,rate:'105',effective:ts('10','06:00').toISOString(),provider:'Synthetic dealer advice',reference:'DEMO-10-MS',evidence:'Synthetic fixture'},
      ],approve:true},ts('09','05:45'));
      const supplier=await run('supplier','omc',{reference:'DEMO-OMC',name:'Synthetic OMC Depot',detail:'Demo supplier'},ts('05','10:00'));
      await run('advance','advance',{supplierId:supplier.id,amount:'100000',reference:'DEMO-UTR-001'},ts('06','10:00'));
      const indent=await run('indent','indent',{productId:diesel.id,quantity:'2010',reference:'DEMO-INDENT',detail:'Synthetic tanker order'},ts('06','11:00'));
      await run('indentApprove','indent-approval',{sourceId:indent.id,reference:'DEMO-OMC-INDENT'},ts('06','12:00'));
      const delivery=await run('delivery','delivery',{indentId:indent.id,reference:'DEMO-DN-001',truck:'DEMO TRUCK',depot:'Synthetic depot',document:'DEMO supplier invoice',status:'RELEASED',evidence:'Synthetic checks. Shortage of 10 L recorded.',
        lines:[{tankId:dieselTank.id,invoiced:'2010',dispatched:'2010',received:'2000',accepted:'2000',basis:'AMBIENT',value:'120000',compartment:'1',density:'830',referenceTemp:'15 °C',before:'500',after:'700',water:'0',seal:'Synthetic check passed'}]},ts('09','18:00'));
      const invoice=await run('invoice','invoice',{supplierId:supplier.id,receiptId:delivery.id,amount:'120000',reference:'DEMO-INV-001',due:month+'-25',detail:'Synthetic approved liability'},ts('09','19:00'));
      await run('allocate','allocation',{sourceId:invoice.id,amount:'100000',reference:'DEMO-ALLOC-001'},ts('09','19:15'));
      const fleet=await run('fleet','fleet',{name:'Demo Logistics',reference:'DEMO-FLEET',detail:'Synthetic fleet customer and PO',limit:'25000',days:30},ts('09','19:20'));
      const handover=await run('shiftOpen','night-open',{label:'Night shift',supervisor:'Demo night manager',float:'2000',meters:[{nozzleId:nozzle.id,open:'10000',attendant:'Demo attendant'}],evidence:'Synthetic opening totaliser'},ts('09','22:00'));
      const shiftId=handover.shiftId!;
      const pre=await run('sale','before-0600',{shiftId,lines:[{nozzleId:nozzle.id,quantity:'40'}],tenders:[{method:'CASH',amount:'4000'}]},ts('10','05:55'));
      await run('boundary','0600-reading',{shiftId,nozzleId:nozzle.id,reading:'10040',nonSale:'0',evidence:'Synthetic boundary reading'},ts('10','06:00'));
      const card=await run('sale','after-0600',{shiftId,lines:[{nozzleId:nozzle.id,quantity:'60'}],tenders:[{method:'CARD',amount:'6120',reference:'DEMO-RRN-001'}]},ts('10','06:05'));
      await run('sale','residual',{shiftId,mode:'RESIDUAL',customerId:fleet.id,lines:[{nozzleId:nozzle.id,quantity:'900',at:ts('10','06:20').toISOString()}],tenders:[
        {method:'CREDIT',amount:'12000'},{method:'CARD',amount:'3880',reference:'DEMO-RRN-002'},{method:'UPI',amount:'75920',reference:'DEMO-UPI-001'}]},ts('10','06:25'));
      const remaining=await db.event.findUniqueOrThrow({where:{outletId_key:{outletId:outlet.id,key:key(month+':residual')}}});
      const drop=await run('cash','cash-drop',{shiftId,direction:'DROP',amount:'4000',reference:'DEMO-SAFE',detail:'Synthetic safe drop'},ts('10','06:30'));
      const close=await run('shiftClose','night-close',{shiftId,meters:[{nozzleId:nozzle.id,close:'11020',test:'10',returned:'10',own:'10',evidence:'10 L returned and 10 L generator use'}],
        denominations:[{value:'500',count:4}],signature:'Demo night manager',evidence:'Synthetic signed handover'},ts('10','07:00'));
      await run('shiftReview','night-review',{sourceId:close.id,evidence:'Synthetic single-user approval'},ts('10','07:30'));
      await run('businessClose','business-day',{date:month+'-09',evidence:'Synthetic reconciliation of the night shift'},ts('10','07:40'));
      await run('dip','dip-after-close',{tankId:dieselTank.id,depth:'598.5',water:'0',detail:'Synthetic stocktake'},ts('10','08:00'));
      await run('cash','cash-deposit',{shiftId,dropId:drop.id,direction:'BANK_FROM_SAFE',amount:'4000',reference:'DEMO-DEPOSIT',detail:'Synthetic cash bank deposit'},ts('10','11:00'));
      await run('settlement','card-settlement',{method:'CARD',gross:'10000',fee:'180',reference:'DEMO-CARD-BATCH',
        matches:[{saleId:card.id,amount:'6120'},{saleId:remaining.id,amount:'3880'}]},ts('12','10:00'));
      await run('collection','old-fleet-collection',{customerId:fleet.id,method:'BANK',amount:'5000',reference:'DEMO-FLEET-UTR'},ts('20','14:00'));
      const utility=await run('bill','electricity',{supplierId:supplier.id,category:'Electricity',amount:'12000',reference:'DEMO-ELECTRIC',due:month+'-28',servicePeriod:month,detail:'Synthetic current-period bill',
        utility:{consumer:'DEMO-CONSUMER',meter:'DEMO-METER',previous:'10000',current:'11000',multiplier:'1',billed:'1000',readingType:'Actual',lines:'Synthetic current invoice charges ₹12,000'}},ts('25','14:00'));
      const employee=await run('employee','employee',{name:'Demo attendant',reference:'DEMO-WORKER',detail:'Synthetic employment',basis:'MONTHLY',status:'EMPLOYEE',start:month+'-01'},ts('02','10:00'));
      const attendance=await run('attendance','attendance',{employeeId:employee.id,month,units:'26',detail:'Synthetic approved attendance'},ts('27','14:00'));
      const wage=await run('wage','wage',{employeeId:employee.id,attendanceId:attendance.id,gross:'20000',employee:'1000',employer:'900',recovery:'500',reimbursement:'300',
        rule:'Synthetic preview inputs for acceptance only',evidence:'Synthetic approved payslip'},ts('28','14:00'));
      const settlementDay=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1,5,30));
      if(settlementDay<now){
        await run('payment','utility-payment',{sourceId:utility.id,amount:'12000',reference:'DEMO-UTILITY-UTR'},settlementDay);
        await run('payment','wage-payment',{sourceId:wage.id,amount:'18800',reference:'DEMO-WAGE-UTR'},settlementDay);
      }
      console.log('Synthetic trading day created: '+pre.document+' and '+card.document);
    }
    const today=localPeriod(now,outlet.priceCutoff);
    const grades=await db.product.findMany({where:{outletId:outlet.id,fuel:true}});
    await run('price','current-price-'+today,{rows:grades.map(g=>({productId:g.id,outletCode:outlet.dealerCode,rate:g.code==='HSD'?'102':'105',
      effective:publicWindow(now,outlet.priceCutoff).toISOString(),provider:'Synthetic dealer advice',reference:'DEMO-'+today+'-'+g.code,evidence:'Demo fixture'})),approve:true},now);
    await (await import('../lib/website-seed.ts')).seedWebsite(outlet.id);
    console.log('Demo ready. Sign in as owner@forecourt.example with DEMO_PASSWORD.');
  }
}finally{await db.$disconnect();}
