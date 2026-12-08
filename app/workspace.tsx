import {WorkspaceReady} from '@/app/admin-loading-provider';
import {sections} from '@/lib/forms';
import {allowed} from '@/lib/access';
import {states} from '@/lib/posting';
import {database} from '@/lib/db';
import type {Viewer} from '@/lib/read';
import {AdminShell} from './admin-ui';
export async function Workspace({user,section,children}:{user:Viewer;section?:string;children:React.ReactNode}){
 const owner=user.roles.includes('owner'),reporting=allowed(user.roles,'reports');
 const alerts=owner?await database().websiteEnquiry.count({where:{outletId:user.outletId,status:'NEW',kind:{in:['CONTACT','FEEDBACK']}}}):0;
 const now=new Date(),until=new Date(now.getTime()+7*86400000);
 const [newEnquiries,expiring]=owner?await Promise.all([database().websiteEnquiry.findMany({where:{outletId:user.outletId,status:'NEW',kind:{in:['CONTACT','FEEDBACK']}},select:{id:true,reference:true,kind:true,created:true},orderBy:{created:'desc'},take:12}),database().websiteEntry.findMany({where:{outletId:user.outletId,kind:'offer',published:true,endsAt:{gt:now,lte:until}},select:{id:true,title:true,endsAt:true},orderBy:{endsAt:'asc'},take:6})]):[[],[]];
 const notices=[...newEnquiries.map(e=>({id:e.id,title:'New '+e.kind.toLowerCase()+' enquiry',detail:e.reference,href:'/admin/website?tab=inbox&search='+encodeURIComponent(e.reference),when:e.created.toISOString()})),...expiring.map(e=>({id:e.id+'-'+e.endsAt?.toISOString(),title:'Offer expiring soon',detail:e.title,href:'/admin/website?kind=offer&edit='+e.id,when:e.endsAt!.toISOString()}))];
 const items=[{key:'staff',label:'Staff workspace',href:'/staff',group:'Overview',icon:'dashboard'},...(reporting?[{key:'dashboard',label:'Overview',href:'/admin',group:'Overview',icon:'chart'}]:[]),
 ...sections.filter(([key,,kinds])=>key==='reports'?reporting:key==='payroll'?allowed(user.roles,'payroll'):reporting||kinds.some(k=>allowed(user.roles,states[k]))).map(([key,label])=>({key,label,href:'/admin/'+key,group:['prices','purchases','inventory','shifts','sales','compliance','maintenance'].includes(key)?'Station operations':['reports'].includes(key)?'Intelligence':key==='settings'?'Administration':'Business & finance',icon:({prices:'fuel',purchases:'box',inventory:'box',shifts:'clock',sales:'chart',customers:'users',suppliers:'users','cash-bank':'money',expenses:'money',payroll:'users',accounts:'money',compliance:'check',maintenance:'settings',reports:'chart',settings:'settings'} as Record<string,string>)[key]})),
 ...(owner?[{key:'digital-reports',label:'Digital reports',href:'/admin/digital-reports',group:'Intelligence',icon:'chart'},{key:'team',label:'Users & permissions',href:'/admin/team',group:'Administration',icon:'users'},{key:'activity',label:'Activity log',href:'/admin/activity',group:'Administration',icon:'clock'},{key:'stations',label:'Station directory',href:'/admin/website?kind=station',group:'Digital & customer',icon:'fuel'},{key:'offers',label:'Offers & promotions',href:'/admin/website?kind=offer',group:'Digital & customer',icon:'web'},{key:'complaints',label:'Complaints',href:'/admin/website?tab=inbox&type=FEEDBACK&category=complaint',group:'Digital & customer',icon:'mail'},{key:'website',label:'Public website',href:'/admin/website',group:'Digital & customer',icon:'web',count:alerts},{key:'inbox',label:'Customer inbox',href:'/admin/website?tab=inbox',group:'Digital & customer',icon:'mail'},{key:'media',label:'Media library',href:'/admin/website?tab=media',group:'Digital & customer',icon:'box'}]:[])];
 return <><AdminShell items={items} section={section??''} outlet={user.outlet.name} demo={user.outlet.demo} role={user.roles.join(', ')} alerts={alerts} notices={notices} userKey={user.id} canPrice={allowed(user.roles,"prices")}>{children}</AdminShell><WorkspaceReady/></>
}

