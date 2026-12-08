import { currentUser } from '@/lib/auth';
import { database } from '@/lib/db';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const user=await currentUser();if(!user?.roles.includes('owner'))return new Response('Forbidden',{status:403});
  const {id}=await params;
  const item=await database().websiteEnquiry.findFirst({where:{id,outletId:user.outletId},select:{attachment:true,attachmentName:true,attachmentType:true}});
  if(!item?.attachment)return new Response('Not found',{status:404});
  return new Response(new Uint8Array(item.attachment),{headers:{'Content-Type':item.attachmentType??'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(item.attachmentName??'attachment'),'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
}
