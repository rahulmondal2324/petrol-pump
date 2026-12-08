import {allowed,currentUser} from '@/lib/auth';
import {report} from '@/lib/read';
import {reportDownload} from '@/lib/xlsx';
export async function GET(request:Request){
 const user=await currentUser();if(!user||!allowed(user.roles,'reports'))return new Response('Forbidden',{status:403});
 const q=new URL(request.url).searchParams,result=await report(user,Object.fromEntries(q));
 return reportDownload([result.headings,...result.rows],'rahul-power-'+result.choice[0],q.get('format'),result.choice[1],result.from+' to '+result.to+' | '+user.outlet.name);
}
