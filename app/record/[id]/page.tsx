import {AdminLink as Link} from '@/app/admin-link';
import { notFound } from 'next/navigation';
import { allowed, requireUser } from '@/lib/auth';
import { database } from '@/lib/db';
import { inr } from '@/lib/calc';
import { states } from '@/lib/posting';
import type { Kind } from '@/lib/input';
import { canSee, kindLabel, shortDate, sources, when } from '@/lib/read';
import { forms, sections } from '@/lib/forms';
import { RecordData } from './record-data';
import { Workspace } from '../../workspace';
import { Print } from './print';
import { EvidenceForm } from '../../quick-forms';

export default async function RecordPage({params}:{params:Promise<{id:string}>}){
  const user=await requireUser();
  const {id}=await params;
  const e=await database().event.findFirst({where:{id,outletId:user.outletId},include:{
    journal:true,movements:{include:{tank:true}},saleLines:{include:{product:true,nozzle:true,price:true}},tenders:true,followups:true,source:true,
    attachments:{select:{id:true,filename:true,sha256:true}},user:{select:{name:true}},
  }});
  if(!e||!canSee(user,e.kind))notFound();
  const receipt=e.kind==='sale';
  const module=sections.find(([, ,kinds])=>kinds.some(kind=>kind===e.kind));
  const choices=receipt?{}:await sources(user);
  return <Workspace user={user} section={module?.[0]}><div className="heading record-heading"><div><p className="eyebrow">{shortDate(e.businessDate)} · {when(e.happened)} IST</p><h1>{receipt?'Receipt':kindLabel(e.kind)}</h1><p className="muted">Reference: {e.document??e.id.slice(0,8)}</p></div><div className="actions">{module&&<Link className="outline" href={'/admin/'+module[0]}>Back to {module[1]}</Link>}<Print/></div></div>
    <section className={'panel '+(receipt?'receipt':'')}><h2>{user.outlet.name}</h2>{receipt&&<p>{user.outlet.address}</p>}
      {!!e.saleLines.length&&<div className="table-scroll"><table><thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>
      {e.saleLines.map(l=><tr key={l.id}><td>{l.product.name}{l.nozzle&&' / '+l.nozzle.label}{l.price&&<small className="block">Price effective {when(l.price.effective)}</small>}</td><td>{l.quantity.toString()} {l.product.unit}</td><td>{inr(l.rate.toString())}</td><td>{inr(l.total.toString())}</td></tr>)}</tbody></table></div>}
      {e.tenders.map(t=><p key={t.id}>{t.method} · {inr(t.amount.toString())}</p>)}
      {!receipt&&<><div className="record-summary"><div><span>Recorded by</span><strong>{e.user.name}</strong></div><div><span>Business date</span><strong>{shortDate(e.businessDate)}</strong></div><div><span>Record status</span><strong className="status-pill resolved">Posted</strong></div></div><h3>Recorded details</h3><RecordData data={e.data as Record<string,unknown>} fields={forms[e.kind as Kind]?.fields??[]} choices={choices}/></>}
    </section>
    {allowed(user.roles,'reports')&&!!e.journal.length&&<section className="panel private-print"><h2>Journal</h2><div className="table-scroll"><table><thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>
    {e.journal.map(j=><tr key={j.id}><td>{j.account}</td><td>{inr(j.debit.toString())}</td><td>{inr(j.credit.toString())}</td></tr>)}</tbody></table></div></section>}
    {allowed(user.roles,'reports')&&!!e.movements.length&&<section className="panel private-print"><h2>Tank movement</h2>{e.movements.map(m=><p key={m.id}>{m.tank.label} · {m.type} · {m.litres.toString()} L · {m.basis} · {inr(m.value.toString())}</p>)}</section>}
    {!receipt&&<section className="panel private-print"><h2>Evidence files</h2>
      {e.attachments.map(a=><p key={a.id}><a href={'/api/evidence/'+a.id}>{a.filename}</a></p>)}
      {allowed(user.roles,states[e.kind as Kind])&&<EvidenceForm eventId={e.id}/>}
    </section>}
    {(e.source&&canSee(user,e.source.kind)||e.followups.some(f=>canSee(user,f.kind)))&&<section className="panel"><h2>Linked records</h2>
      {e.source&&canSee(user,e.source.kind)&&<p><Link href={'/record/'+e.source.id}>{kindLabel(e.source.kind)}</Link></p>}
      {e.followups.filter(f=>canSee(user,f.kind)).map(f=><p key={f.id}><Link href={'/record/'+f.id}>{kindLabel(f.kind)}</Link></p>)}
    </section>}
  </Workspace>;
}
