import {AdminLink as Link} from '@/app/admin-link';
import { redirect } from 'next/navigation';
import { allowed, requireUser } from '@/lib/auth';
import { inr, sum } from '@/lib/calc';
import { dashboard, fiscal, when } from '@/lib/read';
import { Workspace } from '../workspace';
import {Icon,RefreshButton} from '../admin-ui';
import {TrendChart} from '../admin-charts';
import {adminAnalytics} from '@/lib/admin-analytics';

export default async function Admin({searchParams}:{searchParams:Promise<{range?:string}>}){
  const user=await requireUser();
  if(!allowed(user.roles,'reports'))redirect('/staff');
  const q=await searchParams;const range=q.range==="30"?30:7;const [data,analytics]=await Promise.all([dashboard(user),adminAnalytics(user,range)]);
  const readiness=!user.outlet.active?'Complete outlet setup':data.held||data.issues||!data.grade.length||data.grade.some(g=>!g.priceVerified)?'Review before opening':'Recorded checks clear';
  const diesel=data.grade.find(g=>g.code==='HSD');
  return <Workspace user={user} section="dashboard">
    <div className="admin-hero"><div><p className="eyebrow">Operations intelligence / {data.day} / FY {fiscal(data.day)}</p><h1>Outlet overview</h1><p>Welcome back. Monitor {user.outlet.name} in one connected workspace.</p>{user.outlet.demo&&<span className="demo">Demo data</span>}</div><div className="actions"><RefreshButton/><Link className="button" href="/admin/reports">Generate report <Icon name="arrow"/></Link></div></div>
    <div className="morning">
      <Link href="/admin/compliance"><small>Opening readiness</small><strong>{readiness}</strong><span>{data.held} held tanks · {data.issues} open issues</span></Link>
      <Link href="/admin/purchases"><small>Diesel cover</small><strong>{diesel?.days?diesel.days.toFixed(1)+' days':'Insufficient history'}</strong><span>{diesel?diesel.stock.toFixed(3)+' L released':'Set up diesel inventory'}</span></Link>
      <Link href="/admin/cash-bank"><small>Yesterday’s safe drops</small><strong>{data.safeDrop.isZero()?'No drops recorded':data.safeDrop.eq(data.banked)?'Deposits fully matched':inr(data.safeDrop.minus(data.banked))+' awaiting bank match'}</strong><span>{inr(data.banked)} deposited of {inr(data.safeDrop)}</span></Link>
    </div>
    <div className="metric-grid">
      <Metric title="Fuel sold" value={sum(data.grade.map(g=>g.litres)).toFixed(3)+' L'} href="/admin/sales"/>
      <Metric title="Recognised sales" value={inr(data.sales)} href="/admin/sales"/>
      <Metric title="Provisional gross profit" value={inr(data.gross)} href="/admin/reports?report=pnl"/>
      <Metric title="Digital clearing" value={inr(data.digitals)} href="/admin/cash-bank"/>
      <Metric title="Fleet receivables" value={inr(data.fleet)} href="/admin/customers"/>
      <Metric title="Supplier advances / payables" value={inr(data.advance)+' / '+inr(data.payable)} href="/admin/suppliers"/>
      <Metric title="Bank book balance" value={inr(data.bank)} href="/admin/cash-bank"/>
      <Metric title="Payroll payable" value={inr(data.wages)} href="/admin/payroll"/>
    </div>
    <div className="dash-split">
      <section className="panel"><div className="heading compact"><div><h2>Revenue trend</h2><strong className="metric">{inr(analytics.total)}</strong></div><div className="actions"><Link className={range===7?'button small':'outline small'} href="/admin?range=7">7 days</Link><Link className={range===30?'button small':'outline small'} href="/admin?range=30">30 days</Link></div></div><TrendChart series={analytics.series}/></section>
      <section className="panel"><h2>Fuel sales mix · Today</h2><p className="chart-caption">Actual quantities by fuel grade</p>{data.grade.map(g=><div className="chart-bar-row" key={g.code}><span>{g.code}</span><div className="chart-bar-track"><i style={{width:Math.max(0,g.litres.toNumber()/Math.max(1,...data.grade.map(x=>x.litres.toNumber()))*100)+'%'}}/></div><strong>{g.litres.toFixed(1)} L</strong></div>)}{!data.grade.length&&<p className="muted">No grades configured.</p>}<Link href="/admin/reports?report=sales">Open sales register →</Link></section>
    </div>
    {analytics.owner&&<><div className="heading compact"><h2>Digital business</h2><Link href="/admin/digital-reports">Digital reports →</Link></div><div className="metric-grid"><Metric title="Published station listings" value={String(analytics.stations)} href="/admin/website?kind=station"/><Metric title="Active promotions" value={String(analytics.offers)} href="/admin/website?kind=offer"/><Metric title="New enquiries" value={String(analytics.inbox.filter(i=>i.status==='NEW').reduce((a,b)=>a+b._count,0))} href="/admin/website?tab=inbox&status=NEW"/><Metric title="Franchise applications" value={String(analytics.inbox.filter(i=>i.kind==='FRANCHISE').reduce((a,b)=>a+b._count,0))} href="/admin/website?tab=inbox&type=FRANCHISE"/></div></>}
    <section className="panel"><div className="heading compact"><h2>Recent activity</h2><Link href="/admin/reports?report=daybook">Day book →</Link></div><div className="table-scroll"><table><thead><tr><th>Activity</th><th>Reference</th><th>Recorded by</th><th>Time</th></tr></thead><tbody>{analytics.recent.map(e=><tr key={e.id}><td>{e.label}</td><td><Link href={'/record/'+e.id}>{e.document??e.id.slice(0,8)}</Link></td><td>{e.user.name}</td><td>{when(e.created)}</td></tr>)}</tbody></table></div>{!analytics.recent.length&&<p className="muted">No visible activity yet.</p>}</section>
    <section className="panel"><div className="heading compact"><h2>Fuel by grade</h2><Link href="/admin/inventory">Inventory register</Link></div><div className="table-scroll"><table><thead><tr><th>Grade</th><th>Sold (L)</th><th>Billed</th><th>Released stock (L)</th><th>Cover</th><th>Last dip</th><th>Price</th></tr></thead>
      <tbody>{data.grade.map(g=><tr key={g.code}><td>{g.name}</td><td>{g.litres.toFixed(3)}</td><td>{inr(g.sales)}</td><td>{g.stock.toFixed(3)}</td><td>{g.days?g.days.toFixed(1)+' days':'Insufficient history'}</td><td>{g.lastDip?when(g.lastDip):'Reading needed'}</td><td>{g.priceVerified?'Verified':'Review needed'}</td></tr>)}</tbody></table></div>
      {!data.grade.length&&<p>Configure the first fuel grade in outlet setup.</p>}</section>
    <section className="panel"><div className="heading compact"><h2>Shift handovers</h2><Link href="/admin/shifts">Shift register</Link></div>
      <p>{data.shifts.length} open · {data.handovers.length} closed today</p>
      {data.handovers.map(h=><p key={h.id}><Link href={'/record/'+h.id}>Expected {inr(h.drawer)} · counted {inr(h.counted)} · variance {inr(h.variance)}</Link></p>)}
    </section>
  </Workspace>;
}
function Metric({title,value,href}:{title:string;value:string;href:string}){
  return <Link href={href} className="panel metric-card"><div className="metric-top"><small>{title}</small><span className="metric-icon"><Icon name={href.includes("sales")?"chart":href.includes("website")?"web":"money"}/></span></div><strong>{value}</strong><div className="metric-foot">View details <Icon name="arrow"/></div></Link>;
}
