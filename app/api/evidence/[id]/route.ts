import { currentUser } from '@/lib/auth';
import { database } from '@/lib/db';
import { canSee } from '@/lib/read';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const user=await currentUser();
  if(!user)return new Response('Forbidden',{status:403});
  const {id}=await params;
  const item=await database().attachment.findFirst({where:{id,event:{outletId:user.outletId}},include:{event:{select:{kind:true}}}});
  if(!item||!canSee(user,item.event.kind))return new Response('Not found',{status:404});
  return new Response(new Uint8Array(item.content),{headers:{'Content-Type':item.mimeType,
    'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(item.filename).replace(/['()]/g,c=>'%'+c.charCodeAt(0).toString(16)),
    'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
}
