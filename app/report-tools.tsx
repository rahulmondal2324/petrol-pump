'use client';
import {useState,useTransition,useEffect,useRef} from 'react';
import {useRouter,usePathname} from 'next/navigation';
import {useLoading,useOperation} from './admin-loading-provider';
import {operationProgress} from '@/lib/loading-state';
export function ExportButtons({query,endpoint='/api/export'}:{query:string;endpoint?:string}){
 const api=useLoading(),[pending,setPending]=useState(false),request=useRef<{id:string;controller:AbortController}|null>(null);
 useEffect(()=>()=>{const r=request.current;if(r){request.current=null;r.controller.abort();api.finish(r.id)}},[api]);
 async function download(format:string){
  if(request.current)return;
  const controller=new AbortController(),message=format==='xlsx'?'Preparing your Excel file...':format==='pdf'?'Preparing your PDF report...':'Preparing your CSV file...';
  const cancel=()=>controller.abort(),id=api.start(message,{cancel});request.current={id,controller};setPending(true);
  const timeout=AbortSignal.timeout(60000),signal=AbortSignal.any([controller.signal,timeout]);
  try{
   const response=await fetch(endpoint+'?'+query+'&format='+format,{signal});
   if(response.status===401||response.status===403)throw new Error('Session expired or access denied. Sign in again if needed.');
   if(!response.ok)throw new Error(response.status===422?'This report is too large. Narrow the report filters and retry.':'Unable to export this report. Please retry.');
   const size=response.headers.get('content-encoding')?0:Number(response.headers.get('content-length')??0),type=response.headers.get('content-type')??'application/octet-stream';
   let blob:Blob;
   if(response.body&&size>0){const reader=response.body.getReader(),chunks:Uint8Array<ArrayBuffer>[]=[];let bytes=0;try{for(;;){const {value,done}=await reader.read();if(done)break;const copy=new Uint8Array(value);chunks.push(copy);bytes+=copy.length;if(request.current?.id===id)api.register({id,message,cancel,progress:operationProgress(bytes,size)})}}finally{reader.releaseLock()}blob=new Blob(chunks,{type})}else blob=await response.blob();
   if(signal.aborted||request.current?.id!==id)return;
   const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1]??'rahul-power-report.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(href),2000);api.notify(true,'Report exported successfully.');
  }catch(error){if(request.current?.id===id)api.notify(false,controller.signal.aborted?'Report download cancelled.':timeout.aborted?'Report download timed out. Please retry.':error instanceof Error&&error.message.startsWith('Session')?error.message:error instanceof Error&&error.message.startsWith('This report')?error.message:'Unable to export this report. Please retry.');}
  finally{api.finish(id);if(request.current?.id===id){request.current=null;setPending(false)}}
 }
 return <div className="actions"><button className="outline" onClick={()=>download('csv')} disabled={pending}>CSV</button><button className="outline" onClick={()=>download('xlsx')} disabled={pending}>Excel</button><button className="outline" onClick={()=>download('pdf')} disabled={pending}>PDF</button><button className="outline" onClick={()=>window.print()}>Print</button></div>
}
export function ReportFilter({children}:{children:React.ReactNode}){
 const router=useRouter(),path=usePathname(),[pending,start]=useTransition();useOperation(pending,undefined,'Generating report...');
 return <form className="panel filter" onSubmit={e=>{e.preventDefault();if(pending)return;const q=new URLSearchParams();new FormData(e.currentTarget).forEach((value,key)=>{if(typeof value==='string')q.append(key,value)});start(()=>router.push(path+'?'+q.toString()))}}><fieldset className="report-filter-fields" disabled={pending}>{children}</fieldset></form>
}
export function DatePresets({from,to}:{from:string;to:string}){
 return <label>Quick range<select defaultValue="" onChange={e=>{const f=e.target.form;if(!f)return;const today=new Date();const ist=new Date(today.getTime()+330*60000).toISOString().slice(0,10);const d=new Date(ist+'T00:00:00Z');let a=ist,b=ist;switch(e.target.value){case 'yesterday':d.setUTCDate(d.getUTCDate()-1);a=b=d.toISOString().slice(0,10);break;case '7':case '30':d.setUTCDate(d.getUTCDate()-Number(e.target.value)+1);a=d.toISOString().slice(0,10);break;case 'month':a=ist.slice(0,8)+'01';break;case 'prev':d.setUTCDate(0);b=d.toISOString().slice(0,10);a=b.slice(0,8)+'01';break;case 'fy':a=(Number(ist.slice(0,4))-(Number(ist.slice(5,7))<4?1:0))+'-04-01';break;case '':a=from;b=to;break;}const fa=f.elements.namedItem('from'),fb=f.elements.namedItem('to');if(fa instanceof HTMLInputElement)fa.value=a;if(fb instanceof HTMLInputElement)fb.value=b;}}><option value="">Custom dates</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="month">This month</option><option value="prev">Previous month</option><option value="fy">Financial year</option></select></label>
}

export function ReportHistory({scope,query,title,base}:{scope:string;query:string;title:string;base:string}){
 const [saved,setSaved]=useState<{query:string;title:string;base:string}[]>([]),[recent,setRecent]=useState<{query:string;title:string;base:string}[]>([]);
 const storeKey='fc-reports:'+scope;
 useEffect(()=>{try{const data=JSON.parse(localStorage.getItem(storeKey)??'{}');setSaved(Array.isArray(data.saved)?data.saved:[]);const history=[{query,title,base},...(Array.isArray(data.recent)?data.recent:[]).filter((e:{query:string;base:string})=>e.query!==query||e.base!==base)].slice(0,6);setRecent(history);localStorage.setItem(storeKey,JSON.stringify({saved:data.saved??[],recent:history}))}catch{}},[storeKey,query,title,base]);
 const save=(list:typeof saved)=>{setSaved(list);try{localStorage.setItem(storeKey,JSON.stringify({saved:list,recent}))}catch{}};
 return <details className="panel report-history"><summary>Saved filters & recent reports</summary><div className="dash-split"><div><h3>Saved filters</h3><button className="outline small" type="button" onClick={()=>save([{query,title,base},...saved.filter(e=>e.query!==query||e.base!==base)].slice(0,12))}>Save current filter</button>{saved.length?saved.map((e,i)=><div key={e.base+'?'+e.query} className="history-row"><a href={e.base+'?'+e.query}>{e.title} <small>{new URLSearchParams(e.query).get('from')} to {new URLSearchParams(e.query).get('to')}</small></a><button className="outline small" type="button" onClick={()=>save(saved.filter((_,j)=>i!==j))}>Remove</button></div>):<p className="muted">No saved filters yet.</p>}</div><div><h3>Recent report views</h3>{recent.map(e=><div key={e.base+'?'+e.query} className="history-row"><a href={e.base+'?'+e.query}>{e.title} <small>{new URLSearchParams(e.query).get('from')} to {new URLSearchParams(e.query).get('to')}</small></a></div>)}</div></div><small>Stored for your account on this browser; exported files are never stored here.</small></details>
}
