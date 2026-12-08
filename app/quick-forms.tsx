'use client';
import { useActionState,useState } from 'react';
import {useOperation} from './admin-ui';
import {useAdminActionState} from './admin-loading-provider';
import Link from 'next/link';
import { attach, feedback, signIn, uploadFeed, uploadPrice, type Result } from './actions';

const initial: Result={ok:false,message:''};
const initialImport: Result&{errorsCsv?:string}={ok:false,message:''};
function Status({result}:{result:Result}){
  return result.message?<p role="status" className={result.ok?'notice':'notice error'}>{result.message}</p>:null;
}
export function LoginForm(){
  const [result,action,pending]=useAdminActionState(signIn,initial); const [show,setShow]=useState(false);useOperation(pending,result,"Signing in securely...");
  return <form action={action} className="form-stack">
    <label>Email<input name="email" type="email" autoComplete="username" required /></label>
    <label>Password<span className="password-wrap"><input aria-label="Password" name="password" type={show?"text":"password"} autoComplete="current-password" required/><button type="button" onClick={()=>setShow(v=>!v)} aria-label={show?"Hide password":"Show password"}>{show?"Hide":"Show"}</button></span></label>
    <label>Authenticator code <small>Required for privileged live accounts</small><input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} /></label>
    <div className="login-options"><label className="check"><input type="checkbox" name="remember" defaultChecked/> Remember me</label><Link href="/forgot-password">Forgot password?</Link></div>
    <button disabled={pending}>{pending?'Signing in…':'Sign in'}</button><Status result={result}/>
  </form>;
}
export function FeedbackForm({bn}:{bn:boolean}){
  const [result,action,pending]=useActionState(feedback,initial);
  return <form action={action} className="form-stack">
    <label>{bn?'আপনার মতামত':'Your feedback'}<textarea name="message" maxLength={1000} minLength={5} rows={3} required/></label>
    <button disabled={pending}>{pending?(bn?'পাঠানো হচ্ছে…':'Sending…'):(bn?'মতামত পাঠান':'Send feedback')}</button><Status result={result}/>
  </form>;
}
export function PriceUpload(){
  const [result,action,pending]=useAdminActionState(uploadPrice,initial);useOperation(pending,result,"Updating fuel prices...");
  return <form action={action} className="form-stack">
    <a href="/api/template">Download the price CSV template</a>
    <label>Dealer price advice CSV<input name="file" type="file" accept=".csv,text/csv" required/></label>
    <label className="check"><input name="unusual" type="checkbox" value="yes"/> Confirm unusually large changes</label>
    <div className="actions"><button type="submit" disabled={pending}>Validate only</button><button name="approve" value="yes" disabled={pending}>Approve and post</button></div>
    <Status result={result}/>
  </form>;
}
export function EvidenceForm({eventId}:{eventId:string}){
  const [result,action,pending]=useAdminActionState(attach,initial);useOperation(pending,result,"Uploading supporting evidence...");
  return <form action={action} className="form-stack">
    <input type="hidden" name="eventId" value={eventId}/>
    <label>Supporting file (PDF, JPEG or PNG)<input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png"/></label>
    <button disabled={pending}>{pending?'Uploading…':'Attach evidence'}</button><Status result={result}/>
  </form>;
}
export function FeedUpload(){
  const [result,action,pending]=useAdminActionState(uploadFeed,initialImport);useOperation(pending,result,"Importing operational records...");
  return <form action={action} className="form-stack">
    <div className="actions"><a href="/api/import-template/pos">POS template</a><a href="/api/import-template/atg">Tank readings template</a><a href="/api/import-template/bank">Settlement template</a></div>
    <label>Feed type<select name="feed"><option value="pos">POS receipts</option><option value="atg">Tank readings</option><option value="bank">Digital settlement</option></select></label>
    <label>Mapped feed CSV<input type="file" name="file" required accept=".csv,text/csv"/></label>
    <div className="actions"><button disabled={pending}>Validate only</button><button disabled={pending} name="approve" value="yes">Post valid documents</button></div>
    <Status result={result}/>
    {result.errorsCsv&&<a download="import-errors.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(result.errorsCsv)}>Download row errors</a>}
  </form>;
}
