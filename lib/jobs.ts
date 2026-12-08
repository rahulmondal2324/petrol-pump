import { timingSafeEqual } from 'node:crypto';
import { database, demoMode } from './db.ts';
import { localPeriod, publicWindow } from './calc.ts';
export function schedulerAuthorised(header:string|null){
  const secret=process.env.SCHEDULER_SECRET;
  if(!secret||secret.length<32||!header?.startsWith('Bearer '))return false;
  const received=Buffer.from(header.slice(7)), expected=Buffer.from(secret);
  return received.length===expected.length&&timingSafeEqual(received,expected);
}
export async function schedule(now=new Date()){
  const db=database();
  const outlets=await db.outlet.findMany({where:{demo:demoMode(),active:true}});
  const hour=now.toISOString().slice(0,13);
  const result=await db.job.createMany({data:outlets.map(o=>({outletId:o.id,key:'checks:'+hour,kind:'OUTLET_CHECKS'})),skipDuplicates:true});
  return result.count;
}
export async function work(now=new Date()){
  const db=database();
  return db.$transaction(async tx=>{
    const batch=await tx.$queryRaw<{id:string}[]>`SELECT j.id FROM "Job" j JOIN "Outlet" o ON o.id=j."outletId"
      WHERE j.status='QUEUED' AND o.demo=${demoMode()} ORDER BY j.created LIMIT 1 FOR UPDATE OF j SKIP LOCKED`;
    if(!batch.length)return false;
    const job=await tx.job.findUniqueOrThrow({where:{id:batch[0].id},include:{outlet:true}});
    const window=publicWindow(now,job.outlet.priceCutoff);
    const products=await tx.product.findMany({where:{outletId:job.outletId,fuel:true},include:{prices:{where:{effective:{gte:window,lte:now},OR:[{until:null},{until:{gt:now}}]}}}});
    const missing=products.filter(p=>!p.prices.length).map(p=>p.code);
    await tx.session.deleteMany({where:{expires:{lte:now}}});
    await tx.loginThrottle.deleteMany({where:{window:{lt:new Date(now.getTime()-24*3600_000)}}});
    await tx.job.update({where:{id:job.id},data:{status:'DONE',completed:now,result:{day:localPeriod(now,job.outlet.priceCutoff),missingPriceGrades:missing}}});
    return true;
  });
}
