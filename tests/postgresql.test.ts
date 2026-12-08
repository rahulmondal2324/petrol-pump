import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { database } from '../lib/db.ts';
import { A, post } from '../lib/posting.ts';
import { d, sum } from '../lib/calc.ts';

test('synthetic PostgreSQL posting, replay, locking and posted balances',{skip:!process.env.FORECOURT_DB_TEST},async t=>{
  assert.equal(process.env.APP_MODE,'demo','Integration tests require a dedicated synthetic database');
  const db=database();
  try{
    const owner=await db.user.findUniqueOrThrow({where:{email:'owner@forecourt.example'}});
    const outletId=owner.outletId;
    const dupe=await db.event.findFirstOrThrow({where:{outletId,document:'DELIVERY:DEMO-DN-001'},include:{movements:true}});
    await t.test('5,990 L book balance, −5 L dip variance and idempotent delivery',async()=>{
      const tank=dupe.movements[0].tankId;
      const book=await db.movement.aggregate({where:{tankId:tank},_sum:{litres:true}});
      assert.equal(book._sum.litres?.toString(),'5990');
      const dip=await db.event.findFirstOrThrow({where:{outletId,kind:'dip'}});
      assert.equal((dip.data as {variance:string}).variance,'-5');
      assert.equal((await post(owner,'delivery',dupe.key,dupe.data,dupe.happened)).id,dupe.id);
      assert.equal(await db.event.count({where:{outletId,document:dupe.document}}),1);
    });
    await t.test('06:00 price segments preserve 40 L and 60 L receipts',async()=>{
      const sales=await db.saleLine.findMany({where:{event:{outletId,document:{in:['R-00000001','R-00000002']}}},include:{price:true},orderBy:{quantity:'asc'}});
      assert.deepEqual(sales.map(s=>s.price?.rate.toString()),['100','102']);
      assert.equal(sum(sales.map(s=>s.total.toString())).toString(),'10120');
    });
    await t.test('OMC, card, fleet and payroll are separate balanced postings',async()=>{
      const amount=async(account:string,kind?:string)=>{
        const entries=await db.journalLine.aggregate({where:{account,event:{outletId,kind}},_sum:{debit:true,credit:true}});
        return d(entries._sum.debit?.toString()??0).minus(entries._sum.credit?.toString()??0).toFixed(2);
      };
      assert.equal(await amount(A.advance),'0.00');
      assert.equal(await amount(A.bank,'advance'),'-100000.00');
      assert.equal(await amount(A.payable,'invoice'),'-120000.00');
      assert.equal(await amount(A.payable,'allocate'),'100000.00');
      assert.equal(await amount(A.bank,'settlement'),'9820.00');
      assert.equal(await amount(A.receivable),'7000.00');
      assert.equal(await amount(A.utility),'12000.00');
      assert.equal(await amount(A.wages),'20000.00');
      assert.equal(await amount(A.employer),'-900.00');
      const unbalanced=await db.$queryRaw`SELECT "eventId" FROM "JournalLine" GROUP BY "eventId" HAVING SUM(debit-credit)<>0`;
      assert.deepEqual(unbalanced,[]);
    });
    await t.test('cashier payroll posting is denied',async()=>{
      const cashier=await db.user.findUniqueOrThrow({where:{email:'cashier@forecourt.example'}});
      await assert.rejects(post(cashier,'wage',randomUUID(),{},new Date()),/Permission denied/);
    });
    await t.test('concurrent shift close posts a single handover',async()=>{
      const nozzle=await db.nozzle.findFirstOrThrow({where:{label:'D2',tank:{outletId}}});
      const at=new Date();
      const opening=await post(owner,'shiftOpen',randomUUID(),{label:'Concurrency test',supervisor:'Demo owner',float:'0',
        meters:[{nozzleId:nozzle.id,open:'0',attendant:'Demo attendant'}],evidence:'Synthetic concurrency test'},at);
      const shift=await db.event.findUniqueOrThrow({where:{id:opening.id!}});
      const update={shiftId:shift.shiftId!,meters:[{nozzleId:nozzle.id,close:'0',test:'0',returned:'0',own:'0'}],denominations:[{value:'500',count:0}],signature:'Demo owner',evidence:'Synthetic concurrency test'};
      const results=await Promise.allSettled([post(owner,'shiftClose',randomUUID(),update,at),post(owner,'shiftClose',randomUUID(),update,at)]);
      assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
      assert.equal(await db.event.count({where:{outletId,shiftId:shift.shiftId,kind:'shiftClose'}}),1);
    });
  }finally{await db.$disconnect();}
});
