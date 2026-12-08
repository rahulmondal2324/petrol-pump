'use server';
import {z} from 'zod';
import {currentUser} from './auth';
import {database} from './db';
import {roles} from './access';
import {revalidatePath} from 'next/cache';
export async function updateStaffRoles(_prev:{ok:boolean;message:string},form:FormData){
 const user=await currentUser();if(!user?.roles.includes('owner'))return {ok:false,message:'Permission denied.'};
 try{
  const id=z.uuid().parse(form.get('id')),next=z.array(z.enum(roles)).min(1).parse([...new Set(form.getAll('roles'))]);
  if(id===user.id)return {ok:false,message:'You cannot change your own access.'};
  const result=await database().$transaction(async tx=>{
   const member=await tx.user.findFirst({where:{id,outletId:user.outletId},select:{id:true,roles:true,name:true,totp:true}});
   if(!member)return false;
   if(member.roles.includes('owner')||next.includes('owner'))return false;
   if(!user.outlet.demo&&!member.totp&&next.some(r=>['manager','accountant','payroll','auditor'].includes(r)))return false;
   await tx.user.update({where:{id},data:{roles:next}});
   await tx.session.deleteMany({where:{userId:id}});
   await tx.adminAudit.create({data:{outletId:user.outletId,actor:user.name,module:'Users',action:'CHANGE_ROLES',recordId:id,detail:{old:member.roles,new:next}}});return true;
  },{isolationLevel:'Serializable'});
  if(!result)return {ok:false,message:'Staff record unavailable, protected owner access, or authenticator setup required for a privileged live role.'};
  revalidatePath('/admin/team');return {ok:true,message:'Access updated. The staff member must sign in again.'};
 }catch{return {ok:false,message:'Unable to update permissions. Select at least one valid role.'}}
}

