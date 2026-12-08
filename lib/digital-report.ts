import {database} from './db';
import type {Viewer} from './read';
import {stamp,activeOffer} from './site-data';
export const digitalReports=[['stations','Station directory'],['fuel','Fuel price history'],['contact','Contact enquiries'],['feedback','Customer feedback'],['complaints','Complaints'],['franchise','Franchise applications'],['offers','Promotions'],['activity','Administrative activity']] as const;
const clean=(x:unknown)=>x===null||x===undefined?'':Array.isArray(x)?x.join(', '):typeof x==='object'?JSON.stringify(x):String(x);
const date=(s:string|undefined,fallback:string)=>s&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))?s:fallback;
export async function digitalReport(u:Viewer,q:Record<string,string|undefined>){
 if(!u.roles.includes('owner'))throw new Error('Forbidden');
 const db=database(),outletId=u.outletId,now=new Date(),today=new Date(now.getTime()+330*60000).toISOString().slice(0,10),from=date(q.from,today.slice(0,8)+'01'),to=date(q.to,today);
 const range={gte:new Date(from+'T00:00:00+05:30'),lt:new Date(new Date(to+'T00:00:00+05:30').getTime()+86400000)};
 const choice=digitalReports.find(x=>x[0]===q.report)??digitalReports[0];let headers:string[]=[],rows:string[][]=[],summary:Record<string,number>={};
 const add=(k:string)=>{summary[k]=(summary[k]??0)+1};
 const limit=10001;
 if(choice[0]==='stations'||choice[0]==='offers'){
  const entries=await db.websiteEntry.findMany({where:{outletId,kind:choice[0]==='stations'?'station':'offer'},orderBy:{title:'asc'},take:limit});
  if(choice[0]==='stations'){
   headers=['Station','Code','Ownership','District','Facilities','Fuel grades','Publication'];
   const outlet=await db.outlet.findUniqueOrThrow({where:{id:outletId},include:{products:{where:{fuel:true},select:{name:true}}}});
   const primary=entries.find(e=>e.slug==='main');const pd=(primary?.data??{}) as Record<string,unknown>;
   rows.push([outlet.name,outlet.dealerCode,clean(pd.type)||'Dealer-operated',outlet.district,clean(pd.facilities??(outlet.settings as Record<string,unknown>).facilities),outlet.products.map(p=>p.name).join(', '),outlet.active?'Active':'Inactive']);
   for(const e of entries.filter(e=>e.slug!=='main')){const d=e.data as Record<string,unknown>;rows.push([e.title,e.slug,clean(d.type)||'Franchise-operated',clean(d.city),clean(d.facilities),clean(d.grades),e.published?'Published':'Draft'])}
   rows=rows.filter(r=>!q.status||r[6]===q.status);rows.forEach(r=>add(r[2]));
  }else{
   headers=['Promotion','Code','Category','Stations','Starts','Expires','Status'];
   rows=entries.map(e=>{const d=e.data as Record<string,unknown>;return [e.title,e.slug,clean(d.category),clean(d.stations)||'All stations',e.startsAt?stamp(e.startsAt):'',e.endsAt?stamp(e.endsAt):'',!e.published?'Draft':activeOffer(e,now)?'Active':e.startsAt&&e.startsAt>now?'Upcoming':'Expired']}).filter(r=>!q.status||r[6]===q.status);rows.forEach(r=>add(r[6]));
  }
 }else if(choice[0]==='fuel'){
  headers=['Fuel grade','Price INR/L','Effective','Ends','Verified','Approved by','Reference'];
  const prices=await db.price.findMany({where:{outletId,effective:range},include:{product:{select:{name:true}}},orderBy:{effective:'desc'},take:limit});
  rows=prices.map(p=>[p.product.name,p.rate.toFixed(2),stamp(p.effective),p.until?stamp(p.until):'',stamp(p.verified),p.approvedBy,p.reference]);rows.forEach(r=>add(r[0]));
 }else if(choice[0]==='activity'){
  headers=['Time','Actor','Module','Action','Record'];
  const audit=await db.adminAudit.findMany({where:{outletId,created:range},orderBy:{created:'desc'},take:limit});
  rows=audit.map(a=>[stamp(a.created),a.actor,a.module,a.action,a.recordId??'']);rows.forEach(r=>add(r[2]));
 }else{
  headers=['Reference','Received','Category','Station ID','Location','Overall rating','Priority','Status','Assigned to','Resolution hours'];
  const kind=choice[0]==='franchise'?'FRANCHISE':choice[0]==='contact'?'CONTACT':'FEEDBACK';
  const items=await db.websiteEnquiry.findMany({where:{outletId,kind,created:range,...(q.status?{status:q.status}:{}),...(choice[0]==='complaints'?{data:{path:['category'],string_contains:'complaint',mode:'insensitive'}}:{})},select:{reference:true,created:true,data:true,status:true,priority:true,assignedTo:true,resolvedAt:true},orderBy:{created:'desc'},take:limit});
  const assignees=await db.user.findMany({where:{outletId},select:{id:true,name:true}});
  rows=items.map(e=>{const d=e.data as Record<string,unknown>,rating=(d.ratings as Record<string,unknown>|undefined)?.overall;return [e.reference,stamp(e.created),clean(d.category),clean(d.station),clean(d.location),clean(rating),e.priority,e.status,assignees.find(a=>a.id===e.assignedTo)?.name??'',e.resolvedAt?((e.resolvedAt.getTime()-e.created.getTime())/3600000).toFixed(2):'']});rows.forEach(r=>add(r[7]));
 }
 const metrics:Record<string,string>={};if(['feedback','complaints','franchise','contact'].includes(choice[0])){const ratings=rows.map(r=>Number(r[5])).filter(v=>v>=1&&v<=5),times=rows.filter(r=>r[9]!=='').map(r=>Number(r[9])).filter(Number.isFinite);if(choice[0]==='feedback'||choice[0]==='complaints')metrics['Average rating']=ratings.length?(ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(2)+' / 5':'No ratings';metrics['Average resolution time']=times.length?(times.reduce((a,b)=>a+b,0)/times.length).toFixed(1)+' hours':'No completed cases';if(choice[0]==='franchise')metrics['Approved share']=rows.length?(rows.filter(r=>r[7]==='APPROVED').length/rows.length*100).toFixed(1)+'%':'No applications'}const truncated=rows.length>10000;return {choice,headers,rows:rows.slice(0,10000),summary,metrics,from,to,truncated,snapshot:['stations','offers'].includes(choice[0])};
}

