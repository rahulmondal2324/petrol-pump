import { currentUser, allowed } from '@/lib/auth';
import { csvContracts, type Feed } from '@/lib/imports';
export async function GET(_request:Request,{params}:{params:Promise<{feed:string}>}){
  const user=await currentUser();
  if(!user||!allowed(user.roles,'setup'))return new Response('Forbidden',{status:403});
  const {feed}=await params;
  if(!Object.hasOwn(csvContracts,feed))return new Response('Not found',{status:404});
  return new Response(csvContracts[feed as Feed].join(',')+'\r\n',{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="'+feed+'-template.csv"','Cache-Control':'no-store'}});
}
