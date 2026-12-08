import {database,demoMode} from '../lib/db.ts';
import {BRAND_NAME,retiredWebsiteContent} from '../lib/brand.ts';
import type {Prisma} from '../generated/prisma/client.ts';

// An explicit, idempotent demo-only content upgrade. Never change financial
// records, credentials, customer messages, or operational outlet identity IDs.
const rename=(s:string)=>s.replace(/Riverbend Fuel Station|Riverbend Fuel & Energy|Riverbend/gi,BRAND_NAME);
function renameValue(value:unknown):unknown{
 if(typeof value==='string')return rename(value);
 if(Array.isArray(value))return value.map(renameValue);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,renameValue(v)]));
 return value;
}
const db=database();
try{
 if(!demoMode())throw new Error('This script only supports APP_MODE=demo.');
 await db.$transaction(async tx=>{
  const outlet=await tx.outlet.findUniqueOrThrow({where:{dealerCode:'DEMO-WB-01'}});
  if(!outlet.demo)throw new Error('Refusing to change a non-demo outlet.');
  if(outlet.name==='Riverbend Fuel Station')await tx.outlet.update({where:{id:outlet.id},data:{name:BRAND_NAME}});
  const entries=await tx.websiteEntry.findMany({where:{outletId:outlet.id}});
  let changed=0;
  for(const e of entries){
   const title=rename(e.title),body=rename(e.body),data=renameValue(e.data) as Prisma.InputJsonValue;
   const published=retiredWebsiteContent(e)?false:e.published;
   if(title===e.title&&body===e.body&&JSON.stringify(data)===JSON.stringify(e.data)&&published===e.published)continue;
   await tx.websiteEntry.update({where:{id:e.id},data:{title,body,data,published}});changed++;
  }
  console.log('Demo branding updated; website entries changed:',changed);
 },{maxWait:30000,timeout:60000});
}finally{await db.$disconnect()}
