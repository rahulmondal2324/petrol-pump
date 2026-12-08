import Decimal from 'decimal.js';
import { database } from './db.ts';
import { d, dateOnly, localPeriod, money, sum } from './calc.ts';
import type { Viewer } from './read.ts';

export async function replenishment(viewer:Viewer){
  const db=database(),outletId=viewer.outletId,now=new Date();
  const day=dateOnly(localPeriod(now,viewer.outlet.cutoff)), start=new Date(day.getTime()-14*86400_000);
  const [tanks,history,orders,outlet]=await Promise.all([
    db.tank.findMany({where:{outletId,held:false},include:{product:true,movements:{select:{litres:true,value:true}}}}),
    db.saleLine.findMany({where:{nozzleId:{not:null},event:{outletId,businessDate:{gte:start,lt:day}}},include:{event:{select:{businessDate:true}}}}),
    db.event.findMany({where:{outletId,kind:'indent'},include:{followups:true}}),
    db.outlet.findUniqueOrThrow({where:{id:outletId},select:{settings:true}}),
  ]);
  const settings=outlet.settings as {leadHours?:string;safetyLitres?:string};
  const grades=[...new Set(tanks.map(t=>t.productId))];
  return grades.map(id=>{
    const active=tanks.filter(t=>t.productId===id), name=active[0].product.name;
    const movements=active.flatMap(t=>t.movements);
    const stock=sum(movements.map(m=>m.litres.toString())), value=sum(movements.map(m=>m.value.toString()));
    const safeCapacity=sum(active.map(t=>t.usable.toString())).minus(stock);
    const rows=history.filter(row=>row.productId===id);
    const salesDays=new Set(rows.map(r=>r.event.businessDate.toISOString())).size;
    const daily=salesDays>=3?sum(rows.map(r=>r.quantity.toString())).div(14):null;
    const inbound=sum(orders.filter(e=>(e.data as {productId:string}).productId===id&&e.followups.some(f=>f.kind==='indentApprove')).map(e=>{
      const original=d((e.data as {quantity:string}).quantity);
      const received=sum(e.followups.filter(f=>f.kind==='delivery').flatMap(f=>{
        const data=f.data as {status:string;lines:{accepted:string}[]};
        return data.status==='RELEASED'?data.lines.map(l=>l.accepted):[];
      }));
      return Decimal.max(0,original.minus(received));
    }));
    const proposal=daily&&daily.gt(0)&&settings.leadHours!==undefined&&settings.safetyLitres!==undefined?
      Decimal.max(0,Decimal.min(safeCapacity,daily.times(settings.leadHours).div(24).plus(settings.safetyLitres).minus(stock).minus(inbound))).toDecimalPlaces(3):null;
    const cost=proposal&&stock.gt(0)?money(proposal.times(value).div(stock)):null;
    const stockout=daily&&daily.gt(0)&&stock.div(daily).lt(365*20)?new Date(now.getTime()+stock.div(daily).times(86400_000).toNumber()):null;
    return {id,name,stock,safeCapacity,salesDays,daily,inbound,proposal,cost,stockout};
  });
}
