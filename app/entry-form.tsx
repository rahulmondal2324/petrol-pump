'use client';

import { useEffect, useState, useTransition } from 'react';
import { forms, type Field, type Option } from '@/lib/forms';
import type { Kind } from '@/lib/input';
import { d, inr, payroll, sum } from '@/lib/calc';
import { submit, type Result } from './actions';
import {AdminLink as Link} from '@/app/admin-link';
import {useOperation} from './admin-ui';

type Value=string|boolean|RecordValue|RecordValue[];
type RecordValue={ [key:string]:Value };
const initial=(fields:Field[]):RecordValue=>Object.fromEntries(fields.map(f=>[f.key,
  f.type==='list'?[initial(f.fields!),...(f.pair?[initial(f.fields!)]:[])]:
  f.type==='object'?f.optional?{}:initial(f.fields!):
  f.type==='checkbox'?false:f.initial??'']));
function clean(value:RecordValue,fields:Field[]):Record<string,unknown>{
  return Object.fromEntries(fields.flatMap<[string,unknown]>(field=>{
    const val=value[field.key];
    if ((val===''&&field.optional) || val===undefined || (typeof val==='object'&&!Array.isArray(val)&&!Object.keys(val).length&&field.optional)) return [];
    if(field.type==='list') return [[field.key,(val as RecordValue[]).map(row=>field.pair?field.fields!.map(f=>row[f.key]):clean(row,field.fields!))]];
    if(field.type==='object') return [[field.key,clean(val as RecordValue,field.fields!)]];
    return [[field.key,val]];
  }));
}
function Controls({fields,value,change,sources,disabled}:{fields:Field[];value:RecordValue;change:(v:RecordValue)=>void;sources:Record<string,Option[]>;disabled:boolean}){
  return <div className="form-grid">{fields.map(field=>{
    const val=value[field.key];
    const update=(next:Value)=>change({...value,[field.key]:next});
    const opts=field.source?sources[field.source]??[]:field.options;
    if(field.type==='list'){
      const rows=val as RecordValue[];
      return <fieldset key={field.key} className="wide"><legend>{field.label}</legend>
        {rows.map((row,index)=><div className="repeat-row" key={index}><Controls fields={field.fields!} value={row} change={next=>update(rows.map((v,i)=>index===i?next:v))} sources={sources} disabled={disabled}/>
          {rows.length>(field.pair?2:1)&&<button type="button" className="outline small" onClick={()=>update(rows.filter((_,i)=>i!==index))}>Remove row {index+1}</button>}</div>)}
        <button type="button" className="outline small" onClick={()=>update([...rows,initial(field.fields!)])}>Add row</button></fieldset>;
    }
    if(field.type==='object'){
      const nested=val as RecordValue;
      return <fieldset key={field.key} className="wide"><legend>{field.label}</legend>
        {field.optional&&<label className="check"><input type="checkbox" checked={!!Object.keys(nested).length} onChange={e=>update(e.target.checked?initial(field.fields!):{})}/> Include details</label>}
        {(!field.optional||!!Object.keys(nested).length)&&<Controls fields={field.fields!} value={nested} change={update} sources={sources} disabled={disabled}/>}</fieldset>;
    }
    if(field.type==='checkbox') return <label className="wide check" key={field.key}><input type="checkbox" checked={!!val} onChange={e=>update(e.target.checked)}/>{field.label}</label>;
    const props={value:String(val??''),required:!field.optional,disabled,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>)=>update(e.target.value)};
    return <label className={field.type==='textarea'?'wide':undefined} key={field.key}>{field.label}
      {opts?<select {...props}><option value="">Select…</option>{opts.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:
      field.type==='textarea'?<textarea {...props} rows={2}/>:<input {...props} type={field.type==='decimal'?'text':field.type} inputMode={field.type==='decimal'?'decimal':undefined}/>}</label>;
  })}</div>;
}
function preview(kind:Kind, values:RecordValue){
  try{
    if(kind==='opening'){
      const stock=sum((values.entries as RecordValue[]).map(v=>String(v.value||0)));
      const total=stock.plus(String(values.cash||0)).plus(String(values.bank||0)).plus(String(values.advance||0)).plus(String(values.receivable||0)).minus(String(values.payable||0));
      return 'Inventory '+inr(stock)+' · Balancing opening equity '+inr(total);
    }
    if(kind==='wage'){
      const p=payroll(...(['gross','employee','recovery','reimbursement','employer'].map(k=>String(values[k]||0)) as [string,string,string,string,string]));
      return 'Net payable '+inr(p.net)+' · Employer cost '+inr(p.cost);
    }
    if(kind==='settlement')return 'Net bank credit '+inr(d(String(values.gross||0)).minus(String(values.fee||0)));
    if(kind==='shiftClose')return 'Counted cash '+inr(sum((values.denominations as RecordValue[]).map(r=>d(String(r.value||0)).times(String(r.count||0)))));
  }catch{return null;}
  return null;
}
export function EntryForm({kind,sources,defaultTime,outlet,date,storage,defaults={}}:{kind:Kind;sources:Record<string,Option[]>;defaultTime:string;outlet:string;date:string;storage:string;defaults?:RecordValue}){
  const spec=forms[kind], draftName='forecourt:'+storage+':'+kind;
  const base=()=>({...initial(spec.fields),...defaults});
  const [value,setValue]=useState<RecordValue>(base);
  const [occurrence,setOccurrence]=useState(defaultTime);
  const [trusted,setTrusted]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [draftFailure,setDraftFailure]=useState(false);
  const [key,setKey]=useState('');
  const [result,setResult]=useState<Result>({ok:false,message:''});
  const [pending,start]=useTransition();useOperation(pending,result,kind==='price'?'Updating fuel prices...':kind==='staffAccount'?'Updating staff account...':kind==='outlet'?'Updating account settings...':kind==='equipment'?'Updating station details...':spec.title+'...');
  const localDraftAllowed=['shiftOpen','shiftClose','boundary','observation','issue'].includes(kind);
  useEffect(()=>{
    const setFresh=()=>setKey(crypto.randomUUID());
    if (!localDraftAllowed) {setFresh();return;}
    try {
      const raw=localStorage.getItem(draftName);
      if(!raw){setFresh();return;}
      const draft=JSON.parse(raw);
      setValue(draft.value);setOccurrence(draft.occurrence);setKey(draft.key);setTrusted(true);setDirty(true);
    } catch {setFresh();}
  },[draftName,localDraftAllowed]);
  useEffect(()=>{
    if(!trusted||!dirty||!key)return;
    try { localStorage.setItem(draftName,JSON.stringify({key,value,occurrence})); }
    catch { setDraftFailure(true); }
  },[draftName,key,value,occurrence,dirty,trusted]);
  const estimation=preview(kind,value);
  return <form className="form-stack" onSubmit={e=>{
    e.preventDefault();
    if(!key||pending)return;
    start(async()=>{
      try{
        const response=await submit(kind,key,occurrence,clean(value,spec.fields));
        setResult(response);
        if(response.ok&&response.id){
          if(localDraftAllowed)try{localStorage.removeItem(draftName);}catch{setDraftFailure(true);}
          setDirty(false);setKey(crypto.randomUUID());setValue(base());setOccurrence(defaultTime);
        }
      }catch{setResult({ok:false,message:'Server confirmation unavailable. Keep this entry open and retry with the same reference.'});}
    });
  }}>
    <p className="context-line">{outlet} · Business date {date} · Asia/Kolkata</p>
    <label>Occurrence time (IST) / সময়<input type="datetime-local" value={occurrence} disabled={pending||!key} onChange={e=>{ setOccurrence(e.target.value);setDirty(true); }} required/></label>
    <Controls fields={spec.fields} value={value} change={v=>{setValue(v);setDirty(true);}} sources={sources} disabled={pending||!key}/>
    {estimation&&<p className="notice">{estimation}</p>}
    {localDraftAllowed&&<label className="check"><input type="checkbox" checked={trusted} onChange={e=>{
      setTrusted(e.target.checked);
      if(!e.target.checked)try{localStorage.removeItem(draftName);}catch{setDraftFailure(true);}
    }}/> Keep a local draft on this trusted terminal</label>}
    {draftFailure&&<p className="notice error">Local storage is unavailable. Keep this tab open until the server confirms.</p>}
    {dirty&&trusted&&!draftFailure&&<p className="muted">Unsynced draft · waiting for server acknowledgement</p>}
    <button disabled={pending||!key}>{pending?'Saving… / সংরক্ষণ…':kind==='price'?'Validate or post':'Submit / জমা দিন'}</button>
    {result.message&&<p role="status" className={result.ok?'notice':'notice error'}>{result.message} {result.id&&<Link href={'/record/'+result.id}>View record</Link>}</p>}
  </form>;
}
