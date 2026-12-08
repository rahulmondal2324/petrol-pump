import { schedule, schedulerAuthorised } from '@/lib/jobs';
export async function POST(request:Request){
  if(!schedulerAuthorised(request.headers.get('authorization')))return new Response('Forbidden',{status:403});
  const queued=await schedule();
  return Response.json({queued},{headers:{'Cache-Control':'no-store'}});
}
