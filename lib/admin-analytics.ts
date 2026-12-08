import {database} from './db';
import type {Viewer} from './read';
import {d,sum,localPeriod} from './calc';
import {canSee,kindLabel} from './read';
export async function adminAnalytics(user:Viewer,days:number){
 const db=database(),outletId=user.outletId, today=localPeriod(new Date(),user.outlet.cutoff),start=new Date(today+'T00:00:00Z');
 const from=new Date(start.getTime()-(days-1)*86400000);
 const rows=await db.journalLine.findMany({where:{event:{outletId,businessDate:{gte:from,lte:start}},account:{startsWith:'4'}},select:{debit:true,credit:true,event:{select:{businessDate:true}}}});
 const byDay=new Map<string,ReturnType<typeof d>>();
 for(const r of rows){const key=r.event.businessDate.toISOString().slice(0,10);byDay.set(key,(byDay.get(key)??d(0)).plus(r.credit.toString()).minus(r.debit.toString()))}
 const series=Array.from({length:days},(_,i)=>{const date=new Date(from.getTime()+i*86400000).toISOString().slice(0,10);return {date,value:(byDay.get(date)??d(0)).toNumber()}})
 const recent=await db.event.findMany({where:{outletId},orderBy:{created:'desc'},take:35,select:{id:true,kind:true,document:true,created:true,user:{select:{name:true}}}});
 const owner=user.roles.includes('owner');
 const [stations,offers,inbox]=owner?await Promise.all([db.websiteEntry.count({where:{outletId,kind:'station',published:true}}),db.websiteEntry.count({where:{outletId,kind:'offer',published:true,AND:[{OR:[{startsAt:null},{startsAt:{lte:new Date()}}]},{OR:[{endsAt:null},{endsAt:{gte:new Date()}}]}]}}),db.websiteEnquiry.groupBy({by:['kind','status'],where:{outletId,kind:{in:['CONTACT','FEEDBACK']}},_count:true})]):[0,0,[]];
 return {series,total:sum(series.map(x=>x.value)),recent:recent.filter(e=>canSee(user,e.kind)).slice(0,7).map(e=>({...e,label:kindLabel(e.kind)})),stations,offers,inbox,owner}
}

