import {AdminLink as Link} from '@/app/admin-link';
import { notFound } from 'next/navigation';
import { allowed, requireUser } from '@/lib/auth';
import { database } from '@/lib/db';
import { inr,sum } from '@/lib/calc';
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
    <section className={'panel record-panel '+(receipt?'receipt':'')}><div className="heading compact"><div><h2>{user.outlet.name}</h2>{receipt&&<p className="muted">{user.outlet.address}</p>}</div><span className="status-pill resolved">Posted</span></div>
      <div className="record-summary"><div><span>Recorded by</span><strong>{e.user.name}</strong></div><div><span>Business date</span><strong>{shortDate(e.businessDate)}</strong></div><div><span>{receipt?'Receipt total':'Recorded at (IST)'}</span><strong>{receipt?inr(sum(e.saleLines.map(l=>l.total.toString()))):when(e.happened)}</strong></div></div>
      {!!e.saleLines.length&&<div className="table-scroll"><table><thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>
      {e.saleLines.map(l=><tr key={l.id}><td>{l.product.name}{l.nozzle&&' / '+l.nozzle.label}{l.price&&<small className="block">Price effective {when(l.price.effective)}</small>}</td><td>{l.quantity.toString()} {l.product.unit}</td><td>{inr(l.rate.toString())}</td><td>{inr(l.total.toString())}</td></tr>)}</tbody></table></div>}
      {!!e.tenders.length&&<div className="record-payment"><h3>Payment breakdown</h3><div className="table-scroll"><table><thead><tr><th>Method</th><th>Amount</th></tr></thead><tbody>{e.tenders.map(t=><tr key={t.id}><td>{t.method.replaceAll('_',' ')}</td><td>{inr(t.amount.toString())}</td></tr>)}</tbody><tfoot><tr><th>Total</th><th>{inr(sum(e.tenders.map(t=>t.amount.toString())))}</th></tr></tfoot></table></div></div>}
      {!receipt&&<><h3>Recorded details</h3><RecordData data={e.data as Record<string,unknown>} fields={forms[e.kind as Kind]?.fields??[]} choices={choices}/></>}
    </section>
    {allowed(user.roles,'reports')&&!!e.journal.length&&<section className="panel private-print"><h2>Journal</h2><div className="table-scroll"><table><thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>
    {e.journal.map(j=><tr key={j.id}><td>{j.account}</td><td>{inr(j.debit.toString())}</td><td>{inr(j.credit.toString())}</td></tr>)}</tbody></table></div></section>}
    {allowed(user.roles,'reports')&&!!e.movements.length&&<section className="panel private-print"><h2>Tank movement</h2><div className="table-scroll"><table><thead><tr><th>Tank</th><th>Movement</th><th>Litres</th><th>Basis</th><th>Value</th></tr></thead><tbody>{e.movements.map(m=><tr key={m.id}><td>{m.tank.label}</td><td>{m.type.replaceAll('_',' ')}</td><td>{m.litres.toString()} L</td><td>{m.basis}</td><td>{inr(m.value.toString())}</td></tr>)}</tbody></table></div></section>}
    {!receipt&&<section className="panel private-print"><h2>Evidence files</h2>
      {e.attachments.length?<div className="record-attachments">{e.attachments.map(a=><a className="outline" key={a.id} href={'/api/evidence/'+a.id}>{a.filename} · View file</a>)}</div>:<p className="muted">No supporting files are attached.</p>}
      {allowed(user.roles,states[e.kind as Kind])&&<EvidenceForm eventId={e.id}/>}
    </section>}
    {(e.source&&canSee(user,e.source.kind)||e.followups.some(f=>canSee(user,f.kind)))&&<section className="panel"><h2>Linked records</h2>
      {e.source&&canSee(user,e.source.kind)&&<p><Link href={'/record/'+e.source.id}>{kindLabel(e.source.kind)}</Link></p>}
      {e.followups.filter(f=>canSee(user,f.kind)).map(f=><p key={f.id}><Link href={'/record/'+f.id}>{kindLabel(f.kind)}</Link></p>)}
    </section>}
  </Workspace>;
}
