import { createHash } from 'node:crypto';
import { parseCsv } from './calc.ts';
import type { Kind } from './input.ts';

export const csvContracts={
  pos:['device','receipt','shift_id','nozzle_id','sold_at','litres','tender','amount_inr','tender_reference'],
  atg:['device','reading_id','tank_id','observed_at','depth_mm','water_mm','temperature_c'],
  bank:['provider','batch','method','bank_reference','credited_at','gross_inr','fees_inr','receipt_id','matched_inr'],
} as const;
export type Feed=keyof typeof csvContracts;
type Document={rows:number[];kind:Kind;key:string;at:string;payload:unknown};
type RowError={row:number;error:string};
export function importDocuments(feed:Feed, file:string, allowedDevices:string){
  const [header,...rows]=parseCsv(file);
  if(!header||header.join(',')!==csvContracts[feed].join(',')||!rows.length||rows.length>100)
    throw new Error('Use the template headers and between 1 and 100 data rows.');
  const devices=new Set(allowedDevices.split(',').map(d=>d.trim()).filter(Boolean));
  const documents:Document[]=[],errors:RowError[]=[];
  const settlements=new Map<string,{provider:string;batch:string;method:string;reference:string;at:string;gross:string;fee:string;matches:{saleId:string;amount:string}[];rows:number[];bad:boolean}>();
  const unique=new Set<string>();
  const hash=(...fields:string[])=>'feed:'+feed+':'+createHash('sha256').update(JSON.stringify(fields)).digest('hex');
  rows.forEach((row,i)=>{
    const line=i+2;
    if(row.length!==header.length){errors.push({row:line,error:'Unexpected column count'});return;}
    const [device,doc]=row;
    if(!devices.has(device)||!doc){errors.push({row:line,error:'Unknown device or provider, or missing source reference'});return;}
    const key=hash(device,doc);
    if(feed!=='bank'){
      if(unique.has(key)){errors.push({row:line,error:'Duplicate source reference in this file'});return;}
      unique.add(key);
    }
    if(feed==='pos'){
      const [,,shiftId,nozzleId,at,quantity,method,amount,reference]=row;
      documents.push({rows:[line],kind:'sale',key,at,payload:{shiftId,lines:[{nozzleId,quantity,at}],tenders:[{method,amount,reference:reference||undefined}]}});
    }else if(feed==='atg'){
      const [,,tankId,at,depth,water,temperature]=row;
      documents.push({rows:[line],kind:'dip',key,at,payload:{tankId,depth,water,temperature:temperature||undefined,detail:device+' · '+doc}});
    }else{
      const [,,method,reference,at,gross,fee,saleId,amount]=row;
      if(!settlements.has(key))settlements.set(key,{provider:device,batch:doc,method,reference,at,gross,fee,matches:[],rows:[],bad:false});
      const batch=settlements.get(key)!;
      batch.rows.push(line);
      if(batch.method!==method||batch.reference!==reference||batch.at!==at||batch.gross!==gross||batch.fee!==fee){
        batch.bad=true;
        errors.push({row:line,error:'Batch header details conflict with earlier rows'});
      }
      batch.matches.push({saleId,amount});
    }
  });
  for(const [key,batch] of settlements){
    if(batch.bad)continue;
    documents.push({rows:batch.rows,kind:'settlement',key,at:batch.at,payload:{
      method:batch.method,gross:batch.gross,fee:batch.fee,
      reference:[batch.provider,batch.batch,batch.reference].join('/'),matches:batch.matches,
    }});
  }
  return {documents,errors};
}
