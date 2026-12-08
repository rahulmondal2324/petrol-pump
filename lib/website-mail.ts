import nodemailer from 'nodemailer';
import { database,demoMode } from './db.ts';
export async function workWebsiteMail(now=new Date()){
  if(demoMode()||!process.env.SMTP_HOST||!process.env.SMTP_FROM)return false;
  const db=database();
  const mail=await db.$transaction(async tx=>{
    const rows=await tx.$queryRaw<{id:string}[]>`SELECT m.id FROM "WebsiteMail" m JOIN "WebsiteEnquiry" e ON e.id=m."enquiryId" JOIN "Outlet" o ON o.id=e."outletId"
      WHERE o.demo=false AND m.status IN ('QUEUED','SENDING') AND m."nextAttempt"<=${now} AND m.attempts<5 ORDER BY m.created LIMIT 1 FOR UPDATE OF m SKIP LOCKED`;
    if(!rows.length)return null;
    return tx.websiteMail.update({where:{id:rows[0].id},data:{status:'SENDING',attempts:{increment:1},nextAttempt:new Date(now.getTime()+10*60000)}});
  });
  if(!mail)return false;
  try{
    const transport=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:process.env.SMTP_SECURE==='true',requireTLS:process.env.SMTP_SECURE!=='true',
      auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD??''}:undefined,connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000});
    await transport.sendMail({from:process.env.SMTP_FROM,to:mail.recipient,subject:mail.subject,text:mail.body,messageId:'<'+mail.id+'@forecourt.mail>'});
    await db.websiteMail.update({where:{id:mail.id},data:{status:'SENT',sentAt:new Date()}});
  }catch{
    await db.websiteMail.update({where:{id:mail.id},data:{status:mail.attempts>=5?'FAILED':'QUEUED',nextAttempt:new Date(now.getTime()+Math.min(3600000,60000*2**mail.attempts))}});
  }
  return true;
}
