'use server';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createHash, randomUUID } from 'node:crypto';
import { database,demoMode } from './db';
import { currentUser } from './auth';
import { contentInput, contactInput } from './website-validation';
import { imagePaths } from './site-data';
import { z } from 'zod';
import {supportStatuses,franchiseStatuses,priorities,isResolved} from './enquiry-workflow';

export type WebResult={ok:boolean;message:string};
const val=(form:FormData,key:string)=>String(form.get(key)??'').trim();
const failure=(error:unknown):WebResult=>({ok:false,message:error instanceof z.ZodError?error.issues.map(i=>i.message).join(' '):'Unable to save. Please check the details and retry.'});
const timestamp=(value:string)=>value?new Date(value.length===16?value+'+05:30':value):null;
async function owner(){
  const user=await currentUser();
  return user?.roles.includes('owner')?user:null;
}
function refresh(){revalidatePath('/','layout');revalidatePath('/admin/website');}
async function checkedFile(file:FormDataEntryValue|null, imageOnly=false){
  if(!(file instanceof File)||!file.size)return null;
  if(file.size>2_000_000)throw new Error('File must be under 2 MB.');
  const content=new Uint8Array(await file.arrayBuffer());
  const magic=Buffer.from(content.slice(0,12)).toString('hex');
  const mime=magic.startsWith('ffd8ff')?'image/jpeg':magic.startsWith('89504e470d0a1a0a')?'image/png':magic.startsWith('52494646')&&magic.slice(16,24)==='57454250'?'image/webp':!imageOnly&&magic.startsWith('255044462d')?'application/pdf':null;
  if(!mime)throw new Error('Unsupported file type.');
  return {content,mime,filename:file.name.replace(/[^\p{L}\p{N}. _-]/gu,'').slice(0,120)||'attachment'};
}
const rateKey=(value:string)=>createHash('sha256').update(value).digest('hex');
async function throttle(key:string){
  const [attempt]=await database().$queryRaw<{attempts:number}[]>`
    INSERT INTO "LoginThrottle" ("key","attempts","window") VALUES (${key},1,now())
    ON CONFLICT ("key") DO UPDATE SET
    "attempts"=CASE WHEN "LoginThrottle"."window"<now()-interval '15 minutes' THEN 1 ELSE LEAST("LoginThrottle"."attempts"+1,7) END,
    "window"=CASE WHEN "LoginThrottle"."window"<now()-interval '15 minutes' THEN now() ELSE "LoginThrottle"."window" END RETURNING "attempts"`;
  return attempt.attempts<=6;
}
export async function submitWebsiteEnquiry(_previous:WebResult,form:FormData):Promise<WebResult>{
  if(val(form,'website'))return {ok:false,message:'Unable to submit enquiry.'};
  try{
    const ratings=Object.fromEntries(['overall','fuel','staff','cleanliness','facility'].filter(key=>form.has('rating-'+key)).map(key=>[key,val(form,'rating-'+key)]));
    const payload=contactInput.parse({kind:val(form,'kind'),name:val(form,'name'),email:val(form,'email'),phone:val(form,'phone'),station:val(form,'station'),category:val(form,'category'),subject:val(form,'subject'),message:val(form,'message'),consent:form.get('consent')==='on',
      visitDate:val(form,'visitDate'),visitTime:val(form,'visitTime'),ratings,company:val(form,'company'),location:val(form,'location'),experience:val(form,'experience'),land:val(form,'land'),investment:val(form,'investment')});
    const db=database(),head=await headers();
    const address=head.get('x-real-ip')??head.get('x-forwarded-for')?.split(',')[0]?.trim()??'local';
    if(!await throttle(rateKey('website:'+address+':'+payload.email.toLowerCase())))return {ok:false,message:'Too many submissions. Please wait 15 minutes and retry.'};
    if(!await throttle(rateKey('website-origin:'+address)))return {ok:false,message:'Too many submissions. Please wait 15 minutes and retry.'};
    const file=await checkedFile(form.get('attachment'));
    if(payload.kind!=='FEEDBACK'&&file)return {ok:false,message:'Attachments are only available on the feedback form.'};
    const root=await db.outlet.findFirst({where:{active:true,demo:demoMode()},orderBy:{id:'asc'},select:{id:true,demo:true}});
    if(!root)return {ok:false,message:'Enquiries are temporarily unavailable.'};
    let outletId=root.id;
    if(payload.station){
      const station=await db.outlet.findFirst({where:{id:payload.station,active:true,demo:root.demo},select:{id:true}});
      if(station)outletId=station.id;
      else {
        const entry=await db.websiteEntry.findFirst({where:{id:payload.station,kind:'station',published:true,outlet:{active:true,demo:root.demo}},select:{outletId:true}});
        if(!entry)return {ok:false,message:'Select a valid station.'};
        outletId=entry.outletId;
      }
    }
    // Only a deployment operator can enable external notification delivery.
    const reference=payload.kind.slice(0,3)+'-'+randomUUID().slice(0,12).toUpperCase();
    const {kind,name,email,phone,subject,message,...data}=payload;
    await db.$transaction(async tx=>{
      const record=await tx.websiteEnquiry.create({data:{reference,outletId,kind,name,email,phone,subject,message,data,
        ...(file?{attachmentName:file.filename,attachmentType:file.mime,attachment:file.content}:{})}});
      if(!root.demo){
        const messages=[{purpose:'ACK',recipient:email,subject:'Forecourt enquiry '+reference,body:'Thank you for contacting us. Your reference is '+reference+'. Our team will review your enquiry.'}];
        if(process.env.WEBSITE_ADMIN_EMAIL)messages.push({purpose:'ADMIN',recipient:process.env.WEBSITE_ADMIN_EMAIL,subject:'New website enquiry '+reference,body:'A new website enquiry is available in the secure admin inbox. Reference '+reference});
        await tx.websiteMail.createMany({data:messages.map(m=>({...m,enquiryId:record.id}))});
      }
    });
    return {ok:true,message:(kind==='FEEDBACK'?'Feedback reference ': 'Enquiry reference ')+reference};
  }catch(error){return failure(error);}
}
const dataKeys=['subtitle','eyebrow','benefit','category','stations','terms','redemption','rating','reviewDate','station','address','city','pin','hours','phone','type','facilities','grades','lat','lng','email','socialFacebook','socialInstagram','socialLinkedIn','seoTitle','seoDescription','footer','process','eligibility','regions','mission','vision','history','values'] as const;
export async function saveWebsiteContent(_previous:WebResult,form:FormData):Promise<WebResult>{
  const user=await owner();if(!user)return {ok:false,message:'Permission denied.'};
  try{
    const data:Record<string,unknown>={};
    for(const k of dataKeys){const value=val(form,k);if(value)data[k]=value;}
    data.demo=form.get('demo')==='on';data.verified=form.get('verified')==='on';data.featured=form.get('featured')==='on';
    const input=contentInput.parse({id:val(form,'id')||undefined,kind:val(form,'kind'),slug:val(form,'slug'),title:val(form,'title'),body:val(form,'body'),image:val(form,'image'),published:form.get('published')==='on',sortOrder:val(form,'sortOrder'),startsAt:val(form,'startsAt'),endsAt:val(form,'endsAt'),data});
    if(!user.outlet.demo&&input.kind==='testimonial'&&input.data.demo)return {ok:false,message:'Demo reviews may only be published on the demonstration outlet.'};
    if(input.image.startsWith('/marketing/')&&!Object.values(imagePaths).includes(input.image))return {ok:false,message:'Choose an image from the media library.'};
    if(input.image.startsWith('/api/website/media/')){
      const image=await database().websiteMedia.findFirst({where:{id:input.image.split('/').at(-1),outletId:user.outletId}});
      if(!image)return {ok:false,message:'Image unavailable.'};
    }
    const record={kind:input.kind,slug:input.slug,title:input.title,body:input.body,image:input.image||null,published:input.published,sortOrder:input.sortOrder,startsAt:timestamp(input.startsAt),endsAt:timestamp(input.endsAt),data:input.data};
    const db=database();
    const saved=await db.$transaction(async tx=>{
      if(input.image.startsWith('/api/website/media/')&&!await tx.websiteMedia.findFirst({where:{id:input.image.split('/').at(-1),outletId:user.outletId},select:{id:true}}))return false;
      const previous=input.id?await tx.websiteEntry.findFirst({where:{id:input.id,outletId:user.outletId}}):null;
      if(input.id&&!previous)return false;
      const entry=previous?await tx.websiteEntry.update({where:{id:previous.id},data:record}):await tx.websiteEntry.create({data:{...record,outletId:user.outletId}});
      await tx.adminAudit.create({data:{outletId:user.outletId,actor:user.name,module:'CMS',action:!previous?'CREATE':previous.published!==entry.published?(entry.published?'PUBLISH':'UNPUBLISH'):'UPDATE',recordId:entry.id,detail:{kind:entry.kind,slug:entry.slug,previousPublished:previous?.published??null,published:entry.published}}});
      return true;
    },{isolationLevel:'Serializable'});
    if(!saved)return {ok:false,message:'Record unavailable.'};
    refresh();return {ok:true,message:'Website content saved.'};
  }catch(error){return failure(error);}
}
export async function saveWebsiteMedia(_previous:WebResult,form:FormData):Promise<WebResult>{
  const user=await owner();if(!user)return {ok:false,message:'Permission denied.'};
  try{
    const alt=z.string().min(3).max(200).parse(val(form,'alt'));
    const files=form.getAll('file').filter((v):v is File=>v instanceof File&&v.size>0);
    if(!files.length)return {ok:false,message:'Choose an image.'};
    if(files.length>8||files.reduce((n,f)=>n+f.size,0)>2_000_000)return {ok:false,message:'Choose up to 8 images, under 2 MB total per upload.'};
    const attachments=await Promise.all(files.map(f=>checkedFile(f,true)));
    const images=await database().$transaction(async tx=>{
      const saved=[];
      for(const attachment of attachments){
        if(!attachment)continue;
        const checksum=createHash('sha256').update(attachment.content).digest('hex');
        const imageAlt=files.length===1?alt:(alt+' - '+attachment.filename).slice(0,200);
        const image=await tx.websiteMedia.upsert({where:{outletId_checksum:{outletId:user.outletId,checksum}},update:{alt:imageAlt},create:{outletId:user.outletId,alt:imageAlt,checksum,filename:attachment.filename,mime:attachment.mime,content:attachment.content}});
        await tx.adminAudit.create({data:{outletId:user.outletId,actor:user.name,module:'Media',action:'UPLOAD',recordId:image.id,detail:{mime:image.mime}}});saved.push(image.id);
      }return saved;
    });
    refresh();return {ok:true,message:images.length===1?'Image saved. Select it in the content editor: /api/website/media/'+images[0]:images.length+' images saved in the media library.'};
  }catch(error){return failure(error);}
}
export async function updateWebsiteEnquiry(_previous:WebResult,form:FormData):Promise<WebResult>{
  const user=await owner();if(!user)return {ok:false,message:'Permission denied.'};
  try{
    const id=z.uuid().parse(val(form,'id')),status=val(form,'status');
    const reply=z.string().max(4000).parse(val(form,'reply'));
    const note=z.string().max(2000).parse(val(form,'note'));
    const priority=z.enum(priorities).parse(val(form,'priority')||'NORMAL'),assignedTo=val(form,'assignedTo')||null;
    const db=database();
    const result=await db.$transaction(async tx=>{
      const entry=await tx.websiteEnquiry.findFirst({where:{id,outletId:user.outletId}});
      if(!entry)return false;
      if(!(entry.kind==='FRANCHISE'?franchiseStatuses:supportStatuses as readonly string[]).includes(status as never))return false;
      if(assignedTo&&!await tx.user.findFirst({where:{id:assignedTo,outletId:user.outletId},select:{id:true}}))return false;
      const changed=reply&&reply!==entry.reply;
      await tx.websiteEnquiry.update({where:{id},data:{status,priority,assignedTo,resolvedAt:isResolved(status)?entry.resolvedAt??new Date():null,reply:reply||entry.reply,...(changed?{repliedAt:new Date()}:{})}});
      await tx.enquiryHistory.create({data:{enquiryId:id,actor:user.name,oldStatus:entry.status,newStatus:status,note,reply:changed?reply:null}});
      await tx.adminAudit.create({data:{outletId:user.outletId,actor:user.name,module:'Customer support',action:'UPDATE',recordId:id,detail:{oldStatus:entry.status,status,priority,assignedTo}}});
      if(changed&&!user.outlet.demo)await tx.websiteMail.create({data:{enquiryId:id,purpose:'REPLY',recipient:entry.email,subject:'Re: '+entry.subject+' · '+entry.reference,body:reply}});
      return true;
    });
    if(!result)return {ok:false,message:'Enquiry unavailable.'};
    refresh();return {ok:true,message:user.outlet.demo?'Enquiry updated (demo emails are disabled).':'Enquiry updated. New replies are queued for email delivery.'};
  }catch(error){return failure(error);}
}

export async function deleteWebsiteMedia(_previous:WebResult,form:FormData):Promise<WebResult>{
  const user=await owner();if(!user)return {ok:false,message:'Permission denied.'};
  try{
    const id=z.uuid().parse(val(form,'id')),db=database();
    const result=await db.$transaction(async tx=>{
      const image=await tx.websiteMedia.findFirst({where:{id,outletId:user.outletId},select:{id:true}});
      if(!image)return 'Image unavailable.';
      if(await tx.websiteEntry.count({where:{outletId:user.outletId,image:'/api/website/media/'+id}}))return 'Image is referenced by website content. Remove that reference first.';
      await tx.websiteMedia.delete({where:{id}});
      await tx.adminAudit.create({data:{outletId:user.outletId,actor:user.name,module:'Media',action:'DELETE',recordId:id}});
      return '';
    },{isolationLevel:'Serializable'});
    if(result)return {ok:false,message:result};refresh();return {ok:true,message:'Unused image deleted.'};
  }catch(error){return failure(error);}
}
