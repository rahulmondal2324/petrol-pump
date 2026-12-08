'use server';
import {z} from 'zod';
import {randomBytes} from 'node:crypto';
import {database,demoMode} from './db';
import {digest,passwordHash} from './password';
import nodemailer from 'nodemailer';
const generic={ok:true,message:'If an eligible account exists and email recovery is configured, reset instructions will be sent. Otherwise contact your authorised outlet administrator.'};
export async function requestReset(_previous:{ok:boolean;message:string},form:FormData){
 const parsed=z.email().safeParse(String(form.get('email')??'').trim().toLowerCase());
 if(!parsed.success)return {ok:false,message:'Enter a valid email address.'};
 try{
  if(demoMode()||!process.env.SMTP_HOST||!process.env.SMTP_FROM||!process.env.PUBLIC_SITE_URL)return generic;
  const base=new URL(process.env.PUBLIC_SITE_URL);if(base.protocol!=='https:')return generic;
  const db=database(),key=digest('reset:'+parsed.data);
  const [attempt]=await db.$queryRaw<{attempts:number}[]>`INSERT INTO "LoginThrottle" ("key","attempts","window") VALUES (${key},1,now()) ON CONFLICT ("key") DO UPDATE SET "attempts"=CASE WHEN "LoginThrottle"."window"<now()-interval '15 minutes' THEN 1 ELSE LEAST("LoginThrottle"."attempts"+1,6) END,"window"=CASE WHEN "LoginThrottle"."window"<now()-interval '15 minutes' THEN now() ELSE "LoginThrottle"."window" END RETURNING "attempts"`;
  if(attempt.attempts>3)return generic;
  const user=await db.user.findUnique({where:{email:parsed.data},include:{outlet:true}});
  if(!user||user.outlet.demo)return generic;
  const token=randomBytes(32).toString('hex'),hash=digest(token),expiry=new Date(Date.now()+30*60000);
  await db.$transaction([db.passwordReset.deleteMany({where:{userId:user.id}}),db.passwordReset.create({data:{hash,userId:user.id,expires:expiry}})]);
  const link=new URL('/reset-password',base);link.searchParams.set('token',token);
  const transport=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:process.env.SMTP_SECURE==='true',requireTLS:process.env.SMTP_SECURE!=='true',auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD??''}:undefined,connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000});
  try{await transport.sendMail({from:process.env.SMTP_FROM,to:user.email,subject:'Rahul Power Station workspace password reset',text:'Use this one-time link within 30 minutes: '+link.toString()+'\nIf you did not request a reset, ignore this message. Your authenticator is not changed.'})}catch{await db.passwordReset.deleteMany({where:{hash}})}
 }catch{}
 return generic;
}
export async function completeReset(_prev:{ok:boolean;message:string},form:FormData){
 const token=String(form.get('token')??''),password=String(form.get('password')??''),confirm=String(form.get('confirm')??'');
 if(!/^[0-9a-f]{64}$/.test(token))return {ok:false,message:'This reset link is invalid or expired.'};
 if(password.length<12||password.length>200||password!==confirm)return {ok:false,message:'Enter matching passwords of 12 to 200 characters.'};
 try{
  const db=database(),hash=digest(token);
  const done=await db.$transaction(async tx=>{
   const reset=await tx.passwordReset.findUnique({where:{hash},include:{user:{include:{outlet:true}}}});
   if(!reset||reset.expires<=new Date()||reset.user.outlet.demo!==demoMode())return false;
   if(!(await tx.passwordReset.deleteMany({where:{hash,expires:{gt:new Date()}}})).count)return false;
   await tx.user.update({where:{id:reset.userId},data:{password:passwordHash(password)}});
   await tx.session.deleteMany({where:{userId:reset.userId}});
   await tx.passwordReset.deleteMany({where:{userId:reset.userId}});
   await tx.adminAudit.create({data:{outletId:reset.user.outletId,actor:reset.user.name,module:'Authentication',action:'PASSWORD_RESET',recordId:reset.userId}});
   return true;
  },{isolationLevel:'Serializable'});
  return done?{ok:true,message:'Password updated. Sign in with your new password and existing authenticator.'}:{ok:false,message:'This reset link is invalid or expired.'};
 }catch{return {ok:false,message:'Unable to reset password. Request a fresh link.'}}
}

