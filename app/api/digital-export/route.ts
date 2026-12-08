import {currentUser} from '@/lib/auth';
import {digitalReport} from '@/lib/digital-report';
import {reportDownload} from '@/lib/xlsx';
export async function GET(request:Request){
 const user=await currentUser();if(!user?.roles.includes('owner'))return new Response('Forbidden',{status:403});
 const q=new URL(request.url).searchParams,r=await digitalReport(user,Object.fromEntries(q));
 if(r.truncated)return new Response('Report exceeds export limit; narrow filters',{status:422});
 return reportDownload([r.headers,...r.rows],'rahul-power-'+r.choice[0],q.get('format'),r.choice[1],(r.snapshot?'Current snapshot':r.from+' to '+r.to)+' | '+user.outlet.name);
}

