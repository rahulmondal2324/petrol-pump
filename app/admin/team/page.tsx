import Link from 'next/link';
import {redirect} from 'next/navigation';
import {requireUser} from '@/lib/auth';
import {database} from '@/lib/db';
import {permissions,roles} from '@/lib/access';
import {Workspace} from '../../workspace';
import {StaffRoles} from './team-form';
export default async function Team(){
 const user=await requireUser();if(!user.roles.includes('owner'))redirect('/admin');
 const members=await database().user.findMany({where:{outletId:user.outletId},select:{id:true,name:true,email:true,roles:true},orderBy:{name:'asc'}});
 return <Workspace user={user} section="team"><div className="heading"><div><p className="eyebrow">Administration / access control</p><h1>Users & permissions</h1><p className="muted">Outlet-scoped access. Owner accounts are protected from routine role edits.</p></div><Link className="button" href="/admin/settings?action=staffAccount">Add staff account</Link></div><section className="panel"><h2>Staff directory ({members.length})</h2>{members.map(m=><details className="panel ticket" key={m.id}><summary><span><strong>{m.name}</strong><small>{m.email}</small></span>{m.roles.map(role=><span key={role} className="status-pill">{role}</span>)}</summary>{m.id===user.id||m.roles.includes('owner')?<p className="muted">Protected account.</p>:<StaffRoles id={m.id} selected={m.roles}/>}</details>)}</section>
 <section className="panel"><h2>Permission matrix</h2><p className="muted">The same rules are enforced by the server on every operational write and report request.</p><div className="table-scroll"><table><thead><tr><th>Permission</th>{roles.map(r=><th key={r}>{r}</th>)}</tr></thead><tbody>{Object.entries(permissions).map(([name,list])=><tr key={name}><td>{name}</td>{roles.map(r=><td key={r}>{(list as readonly string[]).includes(r)?'Allowed':'—'}</td>)}</tr>)}</tbody></table></div></section></Workspace>
}

