import {AdminLink as Link} from '@/app/admin-link';
import { notFound } from 'next/navigation';
import { requireUser, allowed } from '@/lib/auth';
import { database } from '@/lib/db';
import { inr, localInput, localPeriod, publicWindow, d } from '@/lib/calc';
import { forms, sections } from '@/lib/forms';
import { canSee, kindLabel, report, reports, shortDate, sources, when } from '@/lib/read';
import { replenishment } from '@/lib/forecast';
import { states } from '@/lib/posting';
import { Workspace } from '../../workspace';
import {ExportButtons,DatePresets,ReportHistory,ReportFilter} from '../../report-tools';
import { EntryForm } from '../../entry-form';
import { FeedUpload, PriceUpload } from '../../quick-forms';

export default async function SectionPage({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<Record<string,string|undefined>>}){
  const user=await requireUser();
  const {section}=await params, query=await searchParams;
  const module=sections.find(s=>s[0]===section);
  if(!module)notFound();
  const [,title,kinds]=module;
  const actions=kinds.filter(k=>allowed(user.roles,states[k]));
  const date=localPeriod(new Date(),user.outlet.cutoff);
  if(section==='reports'&&!allowed(user.roles,'reports')||section==='payroll'&&!allowed(user.roles,'payroll')||
     section!=='reports'&&!actions.length&&!allowed(user.roles,'reports'))
    return <Workspace user={user} section={section}><h1>{title}</h1><p className="notice error">Your roles do not allow access.</p></Workspace>;
  const choices=await sources(user);
  if(section==='reports'){
    const info=await report(user,query);
    const reportPage=Math.min(Math.max(1,Math.ceil(info.rows.length/100)),Math.max(1,Number.parseInt(query.page??"1")||1));
    const qs=new URLSearchParams({report:info.choice[0],from:info.from,to:info.to,...query.shift?{shift:query.shift}:{},...query.grade?{grade:query.grade}:{}});
    return <Workspace user={user} section={section}><div className="heading"><div><p className="eyebrow">Business intelligence</p><h1>Report centre</h1><p className="muted">Generate, filter and export recorded financial and operational activity.</p></div><div className="actions"><Link className="outline" href={'/admin/owner-pack?'+qs}>Owner pack</Link><ExportButtons query={qs.toString()}/></div></div>
      {user.roles.includes("owner")&&<div className="actions action-links"><Link className="button" href="/admin/reports">Operational reports</Link><Link className="outline" href="/admin/digital-reports">Digital business reports</Link></div>}<ReportFilter><DatePresets from={info.from} to={info.to}/>
        <label>Report<select name="report" defaultValue={info.choice[0]}>{reports.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>From<input type="date" name="from" defaultValue={info.from}/></label><label>To<input type="date" name="to" defaultValue={info.to}/></label>
        <label>Grade (line-level reports only)<select name="grade" defaultValue={query.grade}><option value="">All grades</option>{choices.products.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select></label>
        <label>Shift (operational reports only)<select name="shift" defaultValue={query.shift}><option value="">All shifts</option>{choices.shifts.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select></label>
        <button>Apply</button></ReportFilter>
      <ReportHistory scope={user.id} query={qs.toString()} title={info.choice[1]} base="/admin/reports"/><section className="panel"><div className="heading compact"><div><h2>{info.choice[1]}</h2><p className="muted">{user.outlet.name} · {info.from} – {info.to} · {info.rows.length} records</p></div></div>{info.choice[0]==='pnl'&&<p>Provisional gross profit {inr(info.gross)} · Operating result {inr(info.net)}</p>}
        {["trial","pnl","balance","flow","daily-summary","monthly-summary","expense-summary","valuation"].includes(info.choice[0])&&<p className="muted">Full outlet ledger totals. Grade and shift filters are not applied to preserve accounting integrity.</p>}{["fuel-summary","tender-summary"].includes(info.choice[0])&&<p className="muted">Gross recorded transaction lines; refunds are reflected in the recognised revenue and expense summaries.</p>}<div className="table-scroll"><table><thead><tr>{info.headings.map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{info.rows.slice((reportPage-1)*100,reportPage*100).map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{j===1&&!info.accounting?<Link href={'/record/'+info.detail[(reportPage-1)*100+i].id}>{v}</Link>:v}</td>)}</tr>)}</tbody></table></div>
        {!info.rows.length&&<p className="muted">No entries for these filters.</p>}<div className="pagination"><span>Page {reportPage} of {Math.max(1,Math.ceil(info.rows.length/100))}</span><div className="actions">{reportPage>1&&<Link className="outline small" href={"?"+qs+"&page="+(reportPage-1)}>Previous</Link>}{reportPage*100<info.rows.length&&<Link className="outline small" href={"?"+qs+"&page="+(reportPage+1)}>Next</Link>}</div></div></section></Workspace>;
  }
  const current=actions.find(k=>k===query.action);
  const now=new Date();
  const gradePrices=section==='prices'?await database().product.findMany({where:{outletId:user.outletId,fuel:true},include:{prices:{where:{effective:{lte:now},verified:{lte:now}},orderBy:{effective:'desc'},take:2}},orderBy:{code:'asc'}}):[];
  const approvedIds=[...new Set(gradePrices.flatMap(g=>g.prices.map(p=>p.approvedBy)))];
  const approvers=approvedIds.length?await database().user.findMany({where:{outletId:user.outletId,id:{in:approvedIds}},select:{id:true,name:true}}):[];
  const forecast=section==='purchases'&&(allowed(user.roles,'reports')||allowed(user.roles,'delivery'))?await replenishment(user):[];
  const visibleKinds=kinds.filter(k=>canSee(user,k));
  const page=Math.max(1,Math.min(100000,Number.parseInt(query.page??"1")||1));const pageSize=[25,50,100].includes(Number(query.size))?Number(query.size):25;const where={outletId:user.outletId,kind:{in:[...visibleKinds]},document:query.q?{contains:query.q.slice(0,120),mode:"insensitive" as const}:undefined};const total=await database().event.count({where});
  const records=await database().event.findMany({where,
    select:{id:true,kind:true,document:true,businessDate:true},orderBy:{created:query.sort==='oldest'?'asc':'desc'},skip:(page-1)*pageSize,take:pageSize});
  return <Workspace user={user} section={section}>
    <div className="heading"><div><p className="eyebrow">{date} · IST</p><h1>{title}</h1></div></div>
    {section==="prices"&&<section className="panel"><div className="heading compact"><div><p className="eyebrow">Verified dealer rate board</p><h2>Current fuel pricing</h2><p className="muted">Current window begins {when(publicWindow(now,user.outlet.priceCutoff))} IST. Confirm each fuel grade for this window; earlier prices remain in history.</p></div><Link href="/admin/reports?report=prices">Price history</Link></div><div className="price-tiles">{gradePrices.map(g=>{const p=g.prices[0],old=g.prices[1],valid=p&&p.effective>=publicWindow(now,user.outlet.priceCutoff)&&(!p.until||p.until>now);return <article className="price-console" key={g.id}><div className="heading compact"><strong>{g.name}</strong><span className={"status-pill "+(valid?"resolved":"draft")}>{valid?"Verified":"Needs verification"}</span></div><strong className="display-price">{valid?inr(p.rate.toString()):"Not verified"}</strong><p>per litre / {g.code}</p>{p&&<small>Latest recorded: {inr(p.rate.toString())} · {when(p.effective)} IST</small>}{old&&<small>Previous {inr(old.rate.toString())} · Difference {inr(d(p.rate.toString()).minus(old.rate.toString()))}</small>}{p&&<small>Approved by {approvers.find(a=>a.id===p.approvedBy)?.name??"Former staff member"} · {p.reference}</small>}</article>})}</div>{!gradePrices.length&&<p className="muted">Configure fuel grades in outlet setup.</p>}</section>}
    {section==='settings'&&<p className="notice">Dealer rules and integrations remain “Needs setup” until the owner has verified the supporting records.</p>}
    {section==='settings'&&allowed(user.roles,'setup')&&<details className="panel"><summary>CSV feed imports</summary><FeedUpload/></details>}
    {!!forecast.length&&<section className="panel"><h2>Replenishment estimate</h2>
      <div className="table-scroll"><table><thead><tr><th>Grade</th><th>Usable headroom</th><th>Open OMC orders</th><th>Stockout at recent usage</th><th>Suggested order</th><th>Estimated cost</th></tr></thead><tbody>
      {forecast.map(s=><tr key={s.id}><td>{s.name}</td><td>{s.safeCapacity.toFixed(3)} L</td><td>{s.inbound.toFixed(3)} L</td>
        <td>{s.stockout?when(s.stockout):'Insufficient history'}</td>
        <td>{s.proposal?s.proposal.toFixed(3)+' L / '+s.proposal.div(1000).toFixed(3)+' kL':s.daily?'Set lead time and safety stock':'Insufficient history'}</td>
        <td>{s.cost?inr(s.cost):'Unavailable'}</td></tr>)}
      </tbody></table></div><p className="muted">Usage uses 14 completed calendar days and requires three days of sales. Stockout excludes inbound. Estimated cost uses the current moving average.</p>
    </section>}
    {actions.length>0&&<div className="actions action-links">{actions.map(kind=><Link className={current===kind?'button':'outline'} key={kind} href={'/admin/'+section+'?action='+kind}>{forms[kind].title}</Link>)}</div>}
    {current&&<section className="entry panel"><h2>{forms[current].title}</h2>
      <EntryForm key={current} kind={current} sources={choices} defaultTime={localInput()} date={date} outlet={user.outlet.name} storage={user.outletId+':'+user.id}/>
      {current==='price'&&<details className="import"><summary>Import dealer CSV</summary><PriceUpload/></details>}
    </section>}
    <section className="panel"><div className="heading compact"><h2>Register</h2><form className="actions"><input aria-label="Search document reference" name="q" placeholder="Document reference" defaultValue={query.q}/><select aria-label="Sort records" name="sort" defaultValue={query.sort??"newest"}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select><select name="size" aria-label="Page size" defaultValue={pageSize}>{[25,50,100].map(n=><option key={n}>{n}</option>)}</select><button className="outline small">Search</button></form></div>
      {records.length?<div className="table-scroll"><table><thead><tr><th>Business date</th><th>Activity</th><th>Reference</th></tr></thead><tbody>
        {records.map(r=><tr key={r.id}><td>{shortDate(r.businessDate)}</td><td>{kindLabel(r.kind)}</td><td><Link href={'/record/'+r.id}>{r.document??r.id.slice(0,8)}</Link></td></tr>)}
      </tbody></table></div>:<p className="muted">No recorded entries.</p>}<div className="pagination"><span>{total} records · Page {page} of {Math.max(1,Math.ceil(total/pageSize))}</span><div className="actions">{page>1&&<Link className="outline small" href={"?"+new URLSearchParams({q:query.q??"",sort:query.sort??"",size:String(pageSize),page:String(page-1)})}>Previous</Link>}{page*pageSize<total&&<Link className="outline small" href={"?"+new URLSearchParams({q:query.q??"",sort:query.sort??"",size:String(pageSize),page:String(page+1)})}>Next</Link>}</div></div>
    </section>
  </Workspace>;
}

