'use client';
import {useEffect,useState,useTransition} from 'react';
import {AdminLink as Link} from '@/app/admin-link';
import {useRouter} from 'next/navigation';
import {signOut} from './actions';
import {useFormStatus} from 'react-dom';
import {useOperation} from './admin-loading-provider';
type Item={key:string;label:string;href:string;group:string;icon:string;count?:number};
type Notice={id:string;title:string;detail:string;href:string;when:string};
import {Brand} from './admin-brand';
export {Brand};
export {AdminProvider,useOperation,useLoading} from './admin-loading-provider';
export function Icon({name}:{name:string}){const paths:Record<string,string>={dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',fuel:'M4 21V4h10v17 M2 21h14 M6 7h6v6H6z M14 13h2a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V9l-4-4',chart:'M3 3v18h18 M7 16v-5 M12 16V7 M17 16v-9',box:'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 5 9-5 M12 12v9',users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-4-4',web:'M3 4h18v16H3z M3 9h18 M7 6h1 M10 6h1',money:'M3 6h18v12H3z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',settings:'M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10',clock:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M12 6v6l4 2',check:'M12 2l9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6z M8 12l3 3 5-6',mail:'M3 5h18v14H3z M3 5l9 8 9-8',search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',menu:'M4 6h16 M4 12h16 M4 18h16',bell:'M5 16h14l-2-3V8a5 5 0 0 0-10 0v5z M10 20h4',sun:'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',arrow:'M5 12h14 M13 6l6 6-6 6'};
 return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]??paths.box}/></svg>
}
export function AdminShell({children,items,section,outlet,demo,role,alerts,notices,userKey,canPrice}:{children:React.ReactNode;items:Item[];section:string;outlet:string;demo:boolean;role:string;alerts:number;notices:Notice[];userKey:string;canPrice:boolean}){
 const [dark,setDark]=useState(false),[compact,setCompact]=useState(false),[mobile,setMobile]=useState(false),[search,setSearch]=useState(''),[closed,setClosed]=useState<string[]>([]);

 useEffect(()=>{try{setDark(localStorage.getItem('fc-admin-theme')==='dark');setCompact(localStorage.getItem('fc-admin-compact')==='true')}catch{}},[]);
 const toggleTheme=()=>setDark(v=>{try{localStorage.setItem('fc-admin-theme',!v?'dark':'light')}catch{}return !v});
 const toggleSidebar=()=>{if(window.innerWidth<850){setMobile(v=>!v);return}setCompact(v=>{try{localStorage.setItem('fc-admin-compact',String(!v))}catch{}return !v})};
 const groups=[...new Set(items.map(i=>i.group))];const current=items.find(i=>i.key===section);
 return <div className={'workspace admin-theme '+(dark?'dark ':'')+(compact?'compact-side ':'')+(mobile?'mobile-open':'')}>
 <aside className="sidebar"><Link href="/admin" className="admin-brand-link"><Brand/></Link><div className="side-caption">OPERATIONS CONSOLE</div><nav aria-label="Workspace">{groups.map(g=><div className="nav-group" key={g}><button className="nav-group-title" onClick={()=>setClosed(v=>v.includes(g)?v.filter(x=>x!==g):[...v,g])} aria-expanded={!closed.includes(g)}>{g}<span>{closed.includes(g)?'+':'−'}</span></button>{(!closed.includes(g)||compact)&&items.filter(i=>i.group===g).map(i=><Link key={i.key} title={i.label} href={i.href} aria-current={section===i.key?'page':undefined} onClick={()=>setMobile(false)}><Icon name={i.icon}/><span>{i.label}</span>{!!i.count&&<b>{i.count}</b>}</Link>)}</div>)}</nav><div className="side-footer"><span className="live-dot"/> {demo?'Demo workspace':'Secure workspace'}<small>FORECOURT OS / 03</small></div></aside>
 {mobile&&<button className="mobile-scrim" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}
 <div className="workspace-body"><header className="topbar"><div className="top-left"><button className="icon-btn" onClick={toggleSidebar} aria-label="Toggle navigation"><Icon name="menu"/></button><div className="breadcrumb"><Link href="/admin">Workspace</Link><span>/</span><strong>{current?.label??'Record'}</strong></div></div>
 <div className="header-tools"><div className="global-search"><Icon name="search"/><input aria-label="Search modules" placeholder="Search workspace…" value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<div className="header-pop search-results">{items.filter(i=>i.label.toLowerCase().includes(search.toLowerCase())).map(i=><Link key={i.key} href={i.href} onClick={()=>setSearch('')}>{i.label}</Link>)}{!items.some(i=>i.label.toLowerCase().includes(search.toLowerCase()))&&<p>No modules found.</p>}</div>}</div><button className="icon-btn" onClick={toggleTheme} aria-label={dark?'Switch to light mode':'Switch to dark mode'} title="Switch theme"><Icon name="sun"/></button><NotificationMenu notices={notices} userKey={userKey} alerts={alerts}/><QuickMenu items={items.filter(i=>i.key!=="prices"||canPrice)}/><details className="header-menu"><summary className="profile-toggle"><span className="avatar">{role.slice(0,1).toUpperCase()}</span><span className="profile-text">{role}<small>{outlet}</small></span></summary><div className="header-pop"><strong>{outlet}</strong><p>{role} access {demo?'· Demo data':''}</p><form action={signOut}><SignOutButton/></form></div></details></div></header>
 <main className="content">{children}</main></div></div>
}
function SignOutButton(){const {pending}=useFormStatus();useOperation(pending,undefined,'Signing out securely...');return <button className="outline small" disabled={pending}>{pending?'Signing out...':'Sign out'}</button>}
export function RefreshButton(){const router=useRouter();const [pending,start]=useTransition();return <button className="outline" disabled={pending} onClick={()=>start(()=>router.refresh())}>{pending?'Refreshing…':'Refresh'}</button>}


function NotificationMenu({notices,userKey,alerts}:{notices:Notice[];userKey:string;alerts:number}){
 const [read,setRead]=useState<string[]>([]),key='fc-notices:'+userKey;
 useEffect(()=>{try{const v=JSON.parse(localStorage.getItem(key)??'[]');setRead(Array.isArray(v)?v:[])}catch{}},[key]);
 const mark=(ids:string[])=>{const values=[...new Set([...read,...ids])].slice(-250);setRead(values);try{localStorage.setItem(key,JSON.stringify(values))}catch{}};
 const unread=notices.filter(n=>!read.includes(n.id)).length;
 return <details className="header-menu"><summary className="icon-btn" aria-label="Notifications"><Icon name="bell"/>{unread>0&&<span className="notification-dot"/>}</summary><div className="header-pop notify-pop"><div className="heading compact"><strong>Notifications</strong><span className="status-pill">{unread} unread</span></div><p className="muted">{alerts} new enquiries awaiting review</p>{notices.length>0&&<button type="button" className="outline small" onClick={()=>mark(notices.map(n=>n.id))}>Mark all as read</button>}<div className="notification-list">{notices.map(n=><Link key={n.id} className={!read.includes(n.id)?'unread':''} onClick={()=>mark([n.id])} href={n.href}><strong>{n.title}</strong><span>{n.detail}</span><small>{new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}).format(new Date(n.when))}</small></Link>)}{!notices.length&&<p>No actionable notifications.</p>}</div><small>Read status saved in this browser.</small></div></details>
}
function QuickMenu({items}:{items:Item[]}){
 const quick=[{k:'staff',title:'Open staff workspace',href:'/staff'},{k:'prices',title:'Update fuel price',href:'/admin/prices?action=price'},{k:'stations',title:'Add station listing',href:'/admin/website?kind=station'},{k:'offers',title:'Create promotion',href:'/admin/website?kind=offer'},{k:'complaints',title:'View complaints',href:'/admin/website?tab=inbox&type=FEEDBACK&category=complaint'},{k:'reports',title:'Generate report',href:'/admin/reports'},{k:'media',title:'Upload media',href:'/admin/website?tab=media'}].filter(q=>items.some(i=>i.key===q.k));
 return <details className="header-menu quick-menu"><summary className="icon-btn" aria-label="Quick actions">+</summary><div className="header-pop"><strong>Quick actions</strong><div className="notification-list">{quick.map(q=><Link href={q.href} key={q.k}>{q.title}</Link>)}</div></div></details>
}