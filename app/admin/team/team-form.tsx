'use client';
import {roles} from '@/lib/access';
import {updateStaffRoles} from '@/lib/team-actions';
import {useOperation} from '../../admin-ui';
import {useAdminActionState} from '@/app/admin-loading-provider';
export function StaffRoles({id,selected}:{id:string;selected:string[]}){
 const [result,action,pending]=useAdminActionState(updateStaffRoles,{ok:false,message:''});useOperation(pending,result,'Updating user permissions...');
 return <form action={action} className="form-stack"><input type="hidden" name="id" value={id}/><div className="actions">{roles.filter(r=>r!=='owner').map(r=><label className="check" key={r}><input type="checkbox" name="roles" value={r} defaultChecked={selected.includes(r)}/>{r}</label>)}</div><button disabled={pending}>Save roles</button>{result.message&&<p className={'notice '+(result.ok?'':'error')} role="status">{result.message}</p>}</form>
}

