'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { allowed, currentUser, login, logout } from '@/lib/auth';
import { post, states } from '@/lib/posting';
import { database, demoMode } from '@/lib/db';
import { input, time, type Kind } from '@/lib/input';
import { csv, parseCsv } from '@/lib/calc';
import { csvContracts, importDocuments, type Feed } from '@/lib/imports';
import { canSee } from '@/lib/read';

export type Result = { ok:boolean; message:string; id?:string };
function message(error: unknown) {
  if (error instanceof z.ZodError) return error.issues.map(i=>i.path.join('.')+': '+i.message).join(' · ');
  if (error instanceof Error && !('code' in error) && !/prisma|database|invocation/i.test(error.message)) return error.message;
  if (error && typeof error==='object' && 'code' in error && error.code==='P2002') return 'This document reference is already posted.';
  return 'Unable to post. Check the selected records and retry.';
}
export async function signIn(_previous:Result, form:FormData): Promise<Result> {
  const email=z.email().safeParse(String(form.get('email')??'').trim().toLowerCase());
  const password=String(form.get('password')??'');
  if (!email.success||password.length>200||!password) return {ok:false,message:'Enter a valid email and password.'};
  let user;
  try { user=await login(email.data,password,String(form.get('code')??''),form.get('remember')==='on'); }
  catch { return {ok:false,message:'Sign-in is temporarily unavailable.'}; }
  if (!user) return {ok:false,message:'Check your credentials and current verification code.'};
  redirect(allowed(user.roles,'reports')?'/admin':'/staff');
}
export async function signOut(){ await logout(); redirect('/login'); }
export async function feedback(_previous:Result, form:FormData):Promise<Result>{
  const parsed=z.string().trim().min(5).max(1000).safeParse(form.get('message'));
  if (!parsed.success) return {ok:false,message:'Enter 5 to 1,000 characters.'};
  try {
    const db=database();
    const outlet=await db.outlet.findFirst({where:{active:true,demo:demoMode()},orderBy:{id:'asc'},select:{id:true}});
    if(!outlet) return {ok:false,message:'Feedback is unavailable.'};
    const record=await db.feedback.create({data:{outletId:outlet.id,message:parsed.data}});
    return {ok:true,message:'Feedback reference '+record.id};
  } catch { return {ok:false,message:'Feedback could not be sent. Please try again.'}; }
}
export async function submit(kind:Kind, key:string, occurrence:string, raw:unknown):Promise<Result>{
  const user=await currentUser();
  if(!user||!Object.hasOwn(input,kind)||!allowed(user.roles,states[kind])) return {ok:false,message:'Permission denied or session expired.'};
  if(!z.uuid().safeParse(key).success) return {ok:false,message:'Invalid submission reference.'};
  try {
    const outcome=await post(user,kind,key,raw,occurrence?time.parse(occurrence):new Date());
    revalidatePath('/admin','layout');
    revalidatePath('/staff');
    revalidatePath('/');
    return {ok:true,...outcome};
  } catch(error){ return {ok:false,message:message(error)}; }
}
export async function uploadPrice(_previous:Result,form:FormData):Promise<Result>{
  const user=await currentUser();
  if(!user||!allowed(user.roles,'prices')) return {ok:false,message:'Permission denied.'};
  try {
    const file=form.get('file');
    if (!(file instanceof File)||file.size>100_000) throw new Error('Choose a CSV smaller than 100 KB.');
    const [header,...rows]=parseCsv(await file.text());
    const columns=['dealer_code','grade','rsp_inr_per_litre','effective_ist','provider','reference','evidence'];
    if(header?.join(',')!==columns.join(',')||!rows.length||rows.length>100) throw new Error('Use the template headings and 1–100 data rows.');
    const products=await database().product.findMany({where:{outletId:user.outletId,fuel:true}});
    const parsed=rows.map((row,i)=>{
      const [outletCode,grade,rate,effective,provider,reference,evidence]=row;
      const productId=products.find(p=>p.code===grade)?.id;
      if(row.length!==7||!productId||outletCode!==user.outlet.dealerCode) throw new Error('Row '+(i+2)+': invalid grade, dealer code or column count.');
      return {outletCode,productId,rate,effective,provider,reference,evidence};
    });
    const outcome=await post(user,'price',crypto.randomUUID(),{rows:parsed,approve:true,confirmUnusual:form.get('unusual')==='yes'},new Date(),form.get('approve')!=='yes');
    revalidatePath('/');
    revalidatePath('/admin','layout');
    return {ok:true,...outcome};
  }catch(error){return {ok:false,message:message(error)};}
}
export async function attach(_previous:Result,form:FormData):Promise<Result>{
  const user=await currentUser();
  const eventId=z.uuid().safeParse(form.get('eventId'));
  const file=form.get('file');
  if(!user||!eventId.success)return {ok:false,message:'Permission denied.'};
  if(!(file instanceof File)||!file.size||file.size>2_000_000)return {ok:false,message:'Choose a file smaller than 2 MB.'};
  try{
    const db=database();
    const event=await db.event.findFirst({where:{id:eventId.data,outletId:user.outletId},select:{id:true,kind:true}});
    if(!event||!canSee(user,event.kind)||!allowed(user.roles,states[event.kind as Kind]))return {ok:false,message:'Permission denied.'};
    const content=new Uint8Array(await file.arrayBuffer());
    const magic=Buffer.from(content.subarray(0,8)).toString('hex');
    const mimeType=magic.startsWith('255044462d')?'application/pdf':magic.startsWith('ffd8ff')?'image/jpeg':magic==='89504e470d0a1a0a'?'image/png':null;
    if(!mimeType)return {ok:false,message:'Select a PDF, JPEG or PNG.'};
    const sha256=createHash('sha256').update(content).digest('hex');
    await db.attachment.upsert({where:{eventId_sha256:{eventId:event.id,sha256}},update:{},
      create:{eventId:event.id,sha256,content,filename:file.name.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,128)||'evidence',mimeType,uploadedBy:user.id}});
    revalidatePath('/record/'+event.id);
    return {ok:true,message:'Evidence saved.'};
  }catch(error){return {ok:false,message:message(error)};}
}

export async function uploadFeed(_previous:Result,form:FormData):Promise<Result&{errorsCsv?:string}>{
  const user=await currentUser();
  if(!user||!allowed(user.roles,'setup'))return {ok:false,message:'Permission denied.'};
  try{
    const feed=String(form.get('feed')??'');
    const file=form.get('file');
    if(!Object.hasOwn(csvContracts,feed)||!(file instanceof File)||file.size>150_000)throw new Error('Choose a supported CSV below 150 KB.');
    const config=user.outlet.settings as {importDevices?:string};
    if(!config.importDevices)throw new Error('Enter approved device or provider IDs in the outlet profile.');
    const {documents,errors}=importDocuments(feed as Feed,await file.text(),config.importDevices);
    let accepted=0;
    const preview=form.get('approve')!=='yes';
    for(const document of documents){
      try{
        await post(user,document.kind,document.key,document.payload,time.parse(document.at),preview);
        accepted++;
      }catch(error){for(const row of document.rows)errors.push({row,error:message(error)});}
    }
    if(!preview)revalidatePath('/admin','layout');
    return {ok:!errors.length,message:accepted+(preview?' documents validated':' documents accepted')+' · '+errors.length+' row errors',
      errorsCsv:errors.length?csv([['row','error'],...errors.map(e=>[e.row,e.error])]):undefined};
  }catch(error){return {ok:false,message:message(error)};}
}
