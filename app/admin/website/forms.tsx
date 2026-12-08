'use client';
import {useState } from 'react';
import {useOperation} from '../../admin-ui';
import {useAdminActionState} from '@/app/admin-loading-provider';
import { saveWebsiteContent,saveWebsiteMedia,updateWebsiteEnquiry,type WebResult } from '@/lib/website-actions';

import {supportStatuses,franchiseStatuses,priorities,labelStatus} from '@/lib/enquiry-workflow';
const initial:WebResult={ok:false,message:''};
type Option={value:string;label:string};
type Content={id:string;kind:string;slug:string;title:string;body:string;image:string|null;published:boolean;sortOrder:number;startsAt:string;endsAt:string;data:Record<string,unknown>};
const fields:Record<string,[string,string,string?][]>={
  settings:[['email','Public contact email','email'],['footer','Footer description','textarea'],['socialFacebook','Facebook URL','url'],['socialInstagram','Instagram URL','url'],['socialLinkedIn','LinkedIn URL','url'],['seoTitle','Homepage SEO title'],['seoDescription','Homepage meta description']],
  hero:[['eyebrow','Eyebrow'],['subtitle','Supporting headline']],
  about:[['mission','Mission','textarea'],['vision','Vision','textarea'],['history','Verified history and timeline','textarea'],['values','Core values','textarea']],
  service:[['category','Availability keyword (matches station facility or grade)']],
  station:[['address','Street address'],['city','City or district'],['pin','PIN code'],['hours','Opening hours'],['phone','Public telephone'],['type','Ownership type'],['facilities','Facilities (comma separated)'],['grades','Fuel grades (comma separated)'],['lat','Latitude','number'],['lng','Longitude','number']],
  offer:[['category','Offer category'],['benefit','Promotional benefit'],['stations','Participating station slugs (comma separated; blank = all)'],['redemption','How to redeem','textarea'],['terms','Terms and conditions','textarea']],
  testimonial:[['rating','Rating (1–5)','number'],['reviewDate','Review date','date'],['station','Station']],
  faq:[['category','Category (e.g. Franchise)']],
  safety:[],
  page:[['seoTitle','SEO title'],['seoDescription','Meta description'],['eligibility','Franchise eligibility','textarea'],['process','Franchise process','textarea'],['regions','Regions']]
};
function Status({result}:{result:WebResult}){return result.message?<p role="status" className={result.ok?'notice':'notice error'}>{result.message}</p>:null}
export function ContentForm({entry,images,kinds,defaultKind}:{entry?:Content;images:Option[];kinds:string[];defaultKind?:string}){
  const [kind,setKind]=useState(entry?.kind??(defaultKind&&kinds.includes(defaultKind)?defaultKind:'hero')),[result,action,pending]=useAdminActionState(saveWebsiteContent,initial);const [message,setMessage]=useState('Saving website content...');useOperation(pending,result,message);
  const [image,setImage]=useState(entry?.image??"");const data=entry?.data??{};
  const str=(v:unknown)=>v==null?'':String(v);
  return <form action={action} onSubmit={e=>{const published=new FormData(e.currentTarget).get('published')==='on';setMessage(kind==='station'?(entry?'Updating station details...':'Creating station listing...'):kind==='offer'?(published?'Publishing promotion...':entry?'Updating promotion...':'Creating promotion...'):kind==='hero'?'Updating homepage banner...':kind==='testimonial'?'Saving testimonial...':kind==='faq'?'Saving FAQ...':kind==='settings'?'Updating website settings...':published?'Publishing website content...':'Saving website content...')}} className="form-stack"><input type="hidden" name="id" defaultValue={entry?.id??''}/>
    <div className="form-grid"><label>Content type<select aria-label="Content type" name="kind" value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Slug<input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required defaultValue={entry?.slug} placeholder="e.g. summer-offer"/></label>
      <label className="wide">Title<input name="title" required maxLength={200} defaultValue={entry?.title}/></label>
      <label className="wide">Body / description<textarea name="body" rows={5} maxLength={8000} defaultValue={entry?.body}/></label>
      <label>Image<select name="image" value={image} onChange={e=>setImage(e.target.value)}><option value="">Default illustrative image</option>{images.map(i=><option key={i.value} value={i.value}>{i.label}</option>)}</select>{image&&<img className="content-preview" src={image} alt="Selected content preview"/>}</label>
      <label>Sort position<input name="sortOrder" type="number" min={0} max={9999} defaultValue={entry?.sortOrder??0}/></label>
      {kind==='offer'&&<><label>Starts at (IST)<input name="startsAt" type="datetime-local" defaultValue={entry?.startsAt}/></label><label>Ends at (IST)<input name="endsAt" type="datetime-local" defaultValue={entry?.endsAt}/></label></>}
      {fields[kind]?.map(([name,label,type])=><label key={name} className={type==='textarea'?'wide':undefined}>{label}{type==='textarea'?<textarea name={name} rows={4} defaultValue={str(data[name])}/>:<input name={name} type={type??'text'} step={name==='lat'||name==='lng'?'any':undefined} min={name==='rating'?1:undefined} max={name==='rating'?5:undefined} defaultValue={str(data[name])}/>}</label>)}
      {kind==='testimonial'&&<><label className="check"><input name="verified" type="checkbox" defaultChecked={data.verified===true}/> Authentic review and authorised photo checked</label><label className="check"><input name="demo" type="checkbox" defaultChecked={data.demo===true}/> Fictional demo review</label></>}
      {kind==='station'&&<label className="check"><input name="featured" type="checkbox" defaultChecked={data.featured===true}/> Feature on homepage</label>}
      <label className="check wide"><input name="published" type="checkbox" defaultChecked={entry?.published??false}/> Publish this content</label>
    </div><button disabled={pending}>{pending?'Saving…':'Save content'}</button><Status result={result}/>
  </form>
}
export function MediaForm(){const [result,action,pending]=useAdminActionState(saveWebsiteMedia,initial);useOperation(pending,result,'Uploading images...');
  return <form action={action} className="form-stack"><label>Image (JPEG, PNG or WebP, under 2 MB)<input name="file" type="file" accept="image/jpeg,image/png,image/webp" multiple required/></label><p className="muted">Up to 8 images, 2 MB total. Drop files onto the file picker or select images.</p><label>Descriptive alt text<input name="alt" required minLength={3} maxLength={200}/></label><button disabled={pending}>{pending?'Uploading…':'Upload public image'}</button><Status result={result}/></form>}
export function EnquiryReview({id,status,reply,kind,priority,assignedTo,users}:{id:string;status:string;reply:string|null;kind:string;priority:string;assignedTo:string|null;users:{id:string;name:string}[]}){
 const [result,action,pending]=useAdminActionState(updateWebsiteEnquiry,initial);const [message,setMessage]=useState('Saving customer response...');useOperation(pending,result,message);
 return <form action={action} onSubmit={e=>{const next=new FormData(e.currentTarget).get("status");setMessage(kind==="FRANCHISE"?"Updating franchise application...":next==="RESOLVED"||next==="CLOSED"?"Resolving customer enquiry...":kind==="FEEDBACK"?"Updating customer feedback...":"Saving customer reply...")}} className="form-stack"><input type="hidden" name="id" value={id}/><label>Status<select name="status" defaultValue={status}>{(kind==='FRANCHISE'?franchiseStatuses:supportStatuses).map(s=><option key={s} value={s}>{labelStatus(s)}</option>)}</select></label><label>Priority<select name="priority" defaultValue={priority}>{priorities.map(p=><option key={p}>{p}</option>)}</select></label><label>Assign staff<select name="assignedTo" defaultValue={assignedTo??''}><option value="">Unassigned</option>{users.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label><label>Internal note<textarea name="note" rows={3} maxLength={2000} placeholder="Visible only to authorised staff"/></label><label>Customer reply<textarea name="reply" rows={4} maxLength={4000} defaultValue={reply??''}/></label><button disabled={pending}>{pending?'Saving.':'Save status and reply'}</button><Status result={result}/></form>
}