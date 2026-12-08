'use client';
import {useEffect,useState} from 'react';
import {requestReset,completeReset} from '@/lib/recovery';
import {useOperation} from './admin-ui';
import {useAdminActionState} from './admin-loading-provider';
import Link from 'next/link';
export function RecoveryForm({token}:{token?:string}){
 const [ready,setReady]=useState(false);useEffect(()=>setReady(true),[]);const [result,action,pending]=useAdminActionState(token?completeReset:requestReset,{ok:false,message:''});useOperation(pending,result,token?'Updating your password securely...':'Preparing account recovery...');
 return <form action={action} className="form-stack">{token?<><input type="hidden" name="token" value={token}/><label>New password<input name="password" type="password" disabled={!ready||pending} autoComplete="new-password" required minLength={12} maxLength={200}/></label><label>Confirm password<input name="confirm" type="password" disabled={!ready||pending} autoComplete="new-password" required minLength={12} maxLength={200}/></label></>:<label>Email<input name="email" type="email" disabled={!ready||pending} required autoComplete="email"/></label>}<button disabled={pending||!ready}>{token?'Reset password':'Send recovery link'}</button>{result.message&&<p role="status" className={'notice '+(result.ok?'':'error')}>{result.message}</p>}<Link href="/login">Back to sign in</Link></form>
}

