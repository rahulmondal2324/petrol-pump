import type { Kind } from './input.ts';
export type Option={ value:string; label:string };
export type Field={key:string;label:string;type?:string;options?:Option[];source?:string;fields?:Field[];optional?:boolean;initial?:string;pair?:boolean};
export type FormSpec={title:string;bn?:string;fields:Field[]};
const f=(key:string,label:string,type='text',initial?:string):Field=>({key,label,type,initial});
const number=(key:string,label:string,initial?:string)=>f(key,label,'decimal',initial);
const note=(key='evidence',label='Evidence / reference')=>f(key,label,'textarea');
const select=(key:string,label:string,source:string):Field=>({key,label,source});
const options=(key:string,label:string,values:readonly string[]):Field=>({key,label,options:values.map(value=>({value,label:value.replaceAll('_',' ')}))});
const list=(key:string,label:string,fields:Field[],pair=false):Field=>({key,label,type:'list',fields,pair});
const object=(key:string,label:string,fields:Field[]):Field=>({key,label,type:'object',fields});
const optional=(field:Field):Field=>({...field,optional:true});
const shift=select('shiftId','Shift / শিফট','openShifts');
const nozzle=select('nozzleId','Nozzle / নজল','nozzles');
const supplier=select('supplierId','Supplier','supplier');
const reference=f('reference','Document reference');
const employee=select('employeeId','Employee','employee');
const bool=(key:string,label:string)=>f(key,label,'checkbox');
const source=(label:string,table:string)=>select('sourceId',label,table);
const terms=[f('name','Name'),reference,note('detail','Details / evidence')];
const customer=select('customerId','Fleet customer','fleet');
const due=f('due','Due date','date');
const month=f('month','Accounting month','month');

export const forms:Record<Kind,FormSpec>={
  outlet:{title:'Outlet profile',fields:[f('name','Outlet name'),note('address','Address'),f('district','District'),f('phone','Contact number','tel'),f('hours','Opening hours'),f('omc','Oil marketing company'),f('dealerCode','Dealer code'),number('cutoff','Business cutoff, minutes after midnight','360'),number('priceCutoff','Daily price cutoff, minutes after midnight','360'),bool('authorisedBrand','Authorised to show OMC name publicly'),object('details','Legal entity and operating details',[f('legalEntity','Legal entity'),f('depot','Depot'),optional(f('facilities','Facilities')),optional(f('registrations','Registrations')),optional(f('openDate','Opening date','date')),optional(f('banks','Bank account aliases')),optional(f('tenders','Tender providers')),optional(f('shifts','Shift times')),optional(options('language','Preferred language',['English','বাংলা'])),optional(number('leadHours','Approved replenishment lead time (hours)')),optional(number('safetyLitres','Default safety stock per grade (L)')),optional(f('importDevices','Approved import IDs, comma separated'))])]},
  equipment:{title:'Map grade, tank, dispenser and nozzle',fields:[f('code','Grade code'),f('name','Grade name'),f('nameBn','Bengali grade name'),f('tank','Tank'),f('dispenser','Dispenser'),f('nozzle','Nozzle'),number('capacity','Tank capacity (L)'),number('usable','Usable capacity (L)'),number('digits','Totaliser digits'),options('basis','Measurement basis',['AMBIENT','COMPENSATED']),f('verifiedUntil','Meter verification until','date'),f('chartVersion','Approved chart version'),list('points','Calibration points',[number('depth','Depth (mm)'),number('volume','Volume (L)')],true)]},
  opening:{title:'Approve opening balances and activate',fields:[list('entries','Opening tanks',[select('tankId','Tank','tanks'),number('litres','Opening litres'),number('value','Stock value (₹)')]),number('cash','Cash in safe (₹)','0'),number('bank','Bank balance (₹)','0'),number('advance','Supplier advances (₹)','0'),number('payable','Supplier payables (₹)','0'),number('receivable','Fleet receivables (₹)','0'),note(),bool('approve','I approve activation at the agreed cutoff')]},
  staffAccount:{title:'Create or update a staff account',fields:[f('email','Account email','email'),f('name','Staff name'),f('password','New password (14 or more characters)','password'),optional(f('totp','Authenticator secret (hexadecimal)','password')),list('roles','Assigned roles',[options('role','Role',['owner','manager','attendant','cashier','inventory','accountant','payroll','auditor'])])]},
  price:{title:'Verify dealer price advice',fields:[list('rows','Rates',[select('productId','Grade','products'),f('outletCode','Dealer code'),number('rate','RSP (₹/L)'),f('effective','Effective time (IST)','datetime-local'),f('provider','Authorised provider'),reference,note()]),bool('approve','Approve and publish when effective'),bool('confirmUnusual','Confirm changes larger than ₹10/L')]},
  indent:{title:'Create a purchase indent',fields:[select('productId','Grade','products'),number('quantity','Order quantity (L)'),reference,note('detail','Order terms and notes')]},
  indentApprove:{title:'Approve indent and record OMC order',fields:[source('Indent','indent'),reference]},
  delivery:{title:'Receive tanker delivery',bn:'ট্যাঙ্কার ডেলিভারি নথিভুক্ত করুন',fields:[optional(select('indentId','Approved indent','indent')),reference,f('truck','Truck number'),f('depot','Depot'),f('document','Delivery note and invoice references'),options('status','Supervisor decision',['RELEASED','HELD']),note('evidence','Sampling, exceptions and supervisor evidence'),list('lines','Compartments and tanks',[select('tankId','Destination tank','tanks'),f('compartment','Compartment'),options('basis','Measurement basis',['AMBIENT','COMPENSATED']),number('invoiced','Invoiced (L)'),number('dispatched','Dispatched (L)'),number('received','Received (L)'),number('accepted','Accepted (L)'),number('value','Accepted landed cost (₹)'),number('density','Reference density'),f('referenceTemp','Reference temperature'),number('before','Before (mm)'),number('after','After (mm)'),number('water','Water depth (mm)'),f('seal','Seal / check status')])]},
  dip:{title:'Enter tank dip and compare stock',fields:[select('tankId','Tank','tanks'),number('depth','Dip depth (mm)'),number('water','Water depth (mm)','0'),optional(f('temperature','Temperature (°C)')),note('detail','Reading evidence')]},
  transfer:{title:'Post a tank transfer',fields:[select('from','Source tank','tanks'),select('to','Destination tank','tanks'),number('quantity','Transferred (L)'),note('detail','Transfer evidence')]},
  shiftOpen:{title:'Open shift',bn:'শিফট শুরু করুন',fields:[f('label','Shift name / শিফটের নাম'),f('supervisor','Supervisor / তত্ত্বাবধায়ক'),number('float','Cash float (₹) / প্রারম্ভিক নগদ'),list('meters','Opening totalisers / প্রারম্ভিক মিটার',[nozzle,number('open','Opening totaliser (L) / প্রারম্ভিক মিটার'),f('attendant','Attendant / কর্মী')]),note()]},
  shiftClose:{title:'Close shift and sign handover',bn:'শিফট শেষ ও হস্তান্তর',fields:[shift,list('meters','Closing totalisers / শেষ মিটার',[nozzle,number('close','Closing totaliser (L) / শেষ মিটার'),number('test','Test litres / পরীক্ষার লিটার','0'),number('returned','Returned to same tank (L) / ট্যাঙ্কে ফেরত','0'),number('own','Generator or own use (L) / নিজস্ব ব্যবহার','0'),optional(note()),optional(object('change','Meter rollover or replacement',[options('kind','Event',['ROLLOVER','REPLACEMENT']),optional(number('oldEnd','Old meter final reading')),optional(number('newStart','Replacement opening reading')),note()]))]),list('denominations','Counted cash / নগদ গণনা',[number('value','Denomination (₹) / মূল্য'),number('count','Count / সংখ্যা')]),f('signature','Signed by / স্বাক্ষরকারী'),note()]},
  shiftReview:{title:'Review signed handover',bn:'হস্তান্তর যাচাই করুন',fields:[source('Shift handover','shiftClose'),note()]},
  boundary:{title:'Record a price-boundary reading',bn:'মূল্য বদলের সময় মিটার লিখুন',fields:[shift,nozzle,number('reading','Totaliser (L)'),number('nonSale','Cumulative test and own-use litres since shift open','0'),note()]},
  observation:{title:'Record dispenser reading or unverified price',bn:'মিটার বা যাচাইহীন মূল্য লিখুন',fields:[shift,nozzle,number('reading','Totaliser (L)'),number('observedRate','Observed rate (₹/L)'),note()]},
  observationResolve:{title:'Resolve price observation',fields:[source('Observation','observation'),note()]},
  sale:{title:'Post a sale',bn:'বিক্রয় নথিভুক্ত করুন',fields:[shift,options('mode','Entry mode',['ITEMISED','RESIDUAL']),optional(customer),list('lines','Receipt items / বিক্রয় আইটেম',[optional(nozzle),optional(select('skuId','Shop item','sku')),optional(number('quantity','Quantity (L or pack) / পরিমাণ')),optional(number('amount','Fuel amount (₹) / মূল্য')),optional(f('at','Item time (IST)','datetime-local'))]),list('tenders','Payments / পেমেন্ট',[options('method','Tender / মাধ্যম',['CASH','UPI','CARD','FLEET_CARD','BANK','VOUCHER','CREDIT']),number('amount','Amount (₹) / টাকা'),optional(reference)]),optional(note('authorisation','Approved credit override'))]},
  refund:{title:'Refund a receipt',fields:[source('Receipt','sale'),note('reason','Reason')]},
  cash:{title:'Post a cash movement',bn:'নগদ লেনদেন নথিভুক্ত করুন',fields:[select('shiftId','Shift / শিফট','shifts'),options('direction','Movement',['DROP','PETTY','OTHER','BANK_FROM_SAFE','BANK_FROM_DRAWER']),optional(select('dropId','Matched safe drop, for safe deposits','drops')),number('amount','Amount (₹)'),reference,note('detail','Details')]},
  supplier:{title:'Add supplier',fields:terms},
  advance:{title:'Record supplier advance',fields:[supplier,number('amount','Amount (₹)'),reference]},
  invoice:{title:'Approve supplier invoice',fields:[supplier,optional(select('receiptId','Matching delivery','delivery')),number('amount','Invoice total (₹)'),reference,due,note('detail','Invoice and cost breakdown')]},
  allocate:{title:'Apply an advance to an invoice',fields:[source('Supplier invoice','invoice'),number('amount','Apply amount (₹)'),reference]},
  settlement:{title:'Reconcile digital settlement',fields:[options('method','Provider tender',['UPI','CARD','FLEET_CARD','VOUCHER']),number('gross','Gross (₹)'),number('fee','Fees deducted (₹)'),reference,list('matches','Matched receipts',[select('saleId','Receipt','sale'),number('amount','Matched (₹)')])]},
  fleet:{title:'Add fleet account',fields:[...terms,number('limit','Credit limit (₹)'),number('days','Payment terms (days)')]},
  collection:{title:'Collect fleet debt',bn:'বকেয়া আদায় করুন',fields:[customer,optional(shift),options('method','Method',['CASH','BANK','UPI']),number('amount','Amount (₹)'),reference]},
  sku:{title:'Register shop SKU',fields:[...terms,f('unit','Stock unit'),number('rate','Inclusive unit price (₹)'),number('quantity','Opening units','0'),number('value','Opening cost (₹)','0'),number('taxRate','Approved GST percentage')]},
  skuReceive:{title:'Receive shop stock',fields:[source('Shop item','sku'),number('quantity','Units'),number('value','Landed stock cost (₹)'),reference]},
  bill:{title:'Record supplier or utility bill',fields:[supplier,f('category','Expense category'),number('amount','Current invoice amount (₹)'),reference,due,f('servicePeriod','Service period'),note('detail','Invoice evidence and excluded old arrears'),optional(object('utility','Electricity meter details',[f('consumer','Consumer number'),f('meter','Meter'),number('previous','Previous reading'),number('current','Current reading'),number('multiplier','Multiplier','1'),number('billed','Billed units (kWh)'),options('readingType','Reading type',['Actual','Estimated','Changed','Rollover']),optional(note('varianceReason','Discrepancy explanation')),note('lines','Energy, fixed/demand, adjustments and credits')]))]},
  payment:{title:'Pay an approved obligation',fields:[source('Invoice, bill or wage payable','obligations'),number('amount','Payment (₹)'),reference]},
  employee:{title:'Register worker',fields:[...terms,options('basis','Pay basis',['MONTHLY','DAILY','HOURLY']),options('status','Employment status',['EMPLOYEE','CONTRACTOR']),f('start','Joining date','date')]},
  attendance:{title:'Approve attendance',fields:[employee,month,number('units','Payable days or hours'),note('detail','Roster, overtime, leave and approval evidence')]},
  wage:{title:'Post payroll payable',fields:[employee,select('attendanceId','Approved attendance','attendance'),number('gross','Gross (₹)'),number('employee','Employee deductions (₹)','0'),number('employer','Employer contributions (₹)','0'),number('recovery','Advance recovery (₹)','0'),number('reimbursement','Reimbursement (₹)','0'),note('rule','Approved rule version and calculations'),note()]},
  compliance:{title:'Record applicability or renewal',fields:[...terms,f('authority','Authority'),due,options('status','Review status',['NEEDS_REVIEW','REVIEWED','EXPIRED','RESOLVED'])]},
  maintenance:{title:'Record maintenance or equipment hold',fields:[...terms,optional(select('tankId','Tank','tanks')),options('status','Status',['OPEN','HOLD','RELEASE','COMPLETE'])]},
  periodLock:{title:'Review and lock month',fields:[month,bool('checks','Shifts, stock, supplier, fleet, bank, utility, payroll and trial balance reviewed'),note()]},
  periodReopen:{title:'Reopen an accounting month',fields:[month,note('evidence','Reopen reason and authorisation')]},
  businessClose:{title:'Close business day',fields:[f('date','Business date','date'),note()]},
  journal:{title:'Post an approved journal',fields:[reference,note('detail','Explanation'),list('lines','Journal lines',[f('account','Account code and name'),number('debit','Debit (₹)','0'),number('credit','Credit (₹)','0'),optional(f('party','Subledger reference'))])]},
  reverse:{title:'Reverse a manual journal',fields:[source('Original journal','journal'),note('reason','Reason')]},
  issue:{title:'Log an exception or issue',bn:'সমস্যা নথিভুক্ত করুন',fields:[optional(shift),reference,note('detail','What happened / বিবরণ')]},
  issueResolve:{title:'Resolve shift issue',fields:[source('Issue','issue'),note('evidence','Resolution and evidence')]},
};

export const sections = [
  ['prices','Fuel prices',['price','observationResolve']],
  ['purchases','Purchases',['indent','indentApprove','delivery']],
  ['inventory','Inventory',['dip','transfer','sku','skuReceive']],
  ['shifts','Shifts',['shiftOpen','boundary','observation','shiftClose','shiftReview','issue','issueResolve','businessClose']],
  ['sales','Sales',['sale','refund']],
  ['customers','Fleet customers',['fleet','collection']],
  ['suppliers','Suppliers',['supplier','advance','invoice','allocate']],
  ['cash-bank','Cash & bank',['cash','settlement']],
  ['expenses','Bills & expenses',['bill','payment']],
  ['payroll','Payroll',['employee','attendance','wage']],
  ['accounts','Accounts',['journal','reverse','periodLock','periodReopen']],
  ['compliance','Compliance',['compliance']],
  ['maintenance','Maintenance',['maintenance']],
  ['reports','Reports',[]],
  ['settings','Outlet setup',['outlet','equipment','opening','staffAccount']],
] as const satisfies readonly (readonly [string,string,readonly Kind[]])[];

export const staffKinds:Kind[]=['shiftOpen','boundary','observation','sale','collection','delivery','cash','issue','shiftClose','shiftReview'];
