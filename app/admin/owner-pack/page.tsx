import { allowed, requireUser } from '@/lib/auth';
import { inr } from '@/lib/calc';
import { dashboard, report } from '@/lib/read';
import { replenishment } from '@/lib/forecast';
import { Workspace } from '../../workspace';
import { Print } from '../../record/[id]/print';

export default async function OwnerPack({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser();
  if(!allowed(user.roles,'reports'))return <Workspace user={user}><h1>Owner pack</h1><p>Access denied.</p></Workspace>;
  const query=await searchParams;
  const [morning,pnl,stock]=await Promise.all([dashboard(user),report(user,{...query,report:'pnl'}),replenishment(user)]);
  return <Workspace user={user} section="reports"><div className="heading"><div><p className="eyebrow">{user.outlet.name} · {morning.day}</p><h1>Owner pack</h1></div><Print/></div>
    <form className="panel filter no-print"><label>From<input type="date" name="from" defaultValue={pnl.from}/></label><label>To<input type="date" name="to" defaultValue={pnl.to}/></label><button>Update</button></form>
    <section className="panel"><h2>Profit for {pnl.from} to {pnl.to}</h2><p>Provisional gross profit {inr(pnl.gross)} · Operating result {inr(pnl.net)}</p></section>
    <section className="panel"><h2>Current cash and obligations</h2><p>Bank book balance {inr(morning.bank)} · Digital clearing {inr(morning.digitals)}</p>
      <p>Fleet receivables {inr(morning.fleet)} · Supplier payable {inr(morning.payable)} · Supplier advances {inr(morning.advance)} · Wages payable {inr(morning.wages)}</p></section>
    <section className="panel"><h2>Released stock and risks</h2>{stock.map(s=><p key={s.id}>{s.name} · {s.stock.toFixed(3)} L released · {s.proposal?s.proposal.toFixed(3)+' L proposed':'No order estimate available'}</p>)}
      <p>{morning.held} held tanks · {morning.issues} unresolved issues · {morning.shifts.length} open shifts</p></section>
  </Workspace>;
}
