import type { Field, Option } from '@/lib/forms';
import { inr } from '@/lib/calc';
import { when } from '@/lib/read';

type Choices = Record<string,Option[]>;
const labels:Record<string,string>={rows:'Fuel price advice',approve:'Approval',confirmUnusual:'Unusual price change confirmed',productId:'Fuel grade',priceId:'Price reference',tankId:'Tank',nozzleId:'Nozzle',sourceId:'Source record',shiftId:'Shift',outletCode:'Dealer code',effective:'Effective time (IST)'};
const label=(key:string,field?:Field)=>labels[key]??field?.label??key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const isObject=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const isId=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const sensitive=(key:string)=>/password|totp|secret|token/i.test(key);
function Value({value,field,name,choices}:{value:unknown;field?:Field;name:string;choices:Choices}){
 if(value===null||value===undefined||value==='')return <span className="muted">Not provided</span>;
 if(typeof value==='boolean')return <span className={'status-pill '+(value?'resolved':'draft')}>{name==='approve'?(value?'Approved':'Not approved'):(value?'Yes':'No')}</span>;
 if(Array.isArray(value)){
   if(!value.length)return <span className="muted">None</span>;
   if(value.every(isObject)){
     const keys=[...new Set(value.flatMap(Object.keys))].filter(k=>!sensitive(k));
     const order=new Map(field?.fields?.map((f,i)=>[f.key,i])??[]);
     keys.sort((a,b)=>(order.get(a)??999)-(order.get(b)??999));
     return <div className="table-scroll record-data-table"><table><thead><tr>{keys.map(k=><th key={k}>{label(k,field?.fields?.find(f=>f.key===k))}</th>)}</tr></thead><tbody>{value.map((row,i)=><tr key={i}>{keys.map(k=><td key={k}><Value value={row[k]} name={k} field={field?.fields?.find(f=>f.key===k)} choices={choices}/></td>)}</tr>)}</tbody></table></div>;
   }
   if(field?.pair&&value.every(Array.isArray))return <div className="table-scroll"><table><thead><tr>{field.fields?.map(f=><th key={f.key}>{f.label}</th>)}</tr></thead><tbody>{value.map((row,i)=><tr key={i}>{(row as unknown[]).map((v,j)=><td key={j}><Value name={field.fields?.[j]?.key??String(j)} value={v} field={field.fields?.[j]} choices={choices}/></td>)}</tr>)}</tbody></table></div>;
   return <ul className="record-value-list">{value.map((v,i)=><li key={i}><Value name={name} value={v} choices={choices}/></li>)}</ul>;
 }
 if(isObject(value))return <RecordData data={value} fields={field?.fields??[]} choices={choices}/>;
 const text=String(value);
 const match=field?.source?choices[field.source]?.find(c=>c.value===text):undefined;
 if(match)return <>{match.label}</>;
 if(name==='rate'&&/^\d+(?:\.\d+)?$/.test(text))return <strong>{inr(text)} / L</strong>;
 if(/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(text)&&!Number.isNaN(Date.parse(text)))return <>{when(new Date(text))} IST</>;
 if(isId(text))return <span title={text}>Ref. {text.slice(0,8)}</span>;
 return <span>{field?.options?.find(o=>o.value===text)?.label??text}</span>;
}
export function RecordData({data,fields,choices}:{data:Record<string,unknown>;fields:Field[];choices:Choices}){
 const entries=Object.entries(data).filter(([key])=>!sensitive(key));
 const order=new Map(fields.map((f,i)=>[f.key,i]));
 entries.sort(([a],[b])=>(order.get(a)??999)-(order.get(b)??999));
 return <dl className="record-data-grid">{entries.map(([key,value])=>{
 const field=fields.find(f=>f.key===key),full=typeof value==='object'&&value!==null;
 return <div className={'record-data-field'+(full?' record-data-wide':'')} key={key}><dt>{label(key,field)}</dt><dd><Value value={value} field={field} name={key} choices={choices}/></dd></div>;
 })}</dl>;
}
