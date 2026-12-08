import { database,demoMode } from '@/lib/db';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const item=await database().websiteMedia.findFirst({where:{id,outlet:{active:true,demo:demoMode()}},select:{content:true,mime:true}});
  if(!item)return new Response('Not found',{status:404});
  return new Response(new Uint8Array(item.content),{headers:{'Content-Type':item.mime,'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=3600'}});
}
