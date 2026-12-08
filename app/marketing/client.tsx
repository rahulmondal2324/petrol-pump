'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';
import { useActionState,useEffect,useMemo,useRef,useState } from 'react';
import { submitWebsiteEnquiry,type WebResult } from '@/lib/website-actions';
import type { Station } from '@/lib/site-data';

const initial:WebResult={ok:false,message:''};
const nav=[['/','Home'],['/about','About us'],['/stations','Find a station'],['/services','Fuel & services'],['/offers','Offers'],['/franchise','Franchise'],['/feedback','Feedback'],['/contact','Contact']];
type Slide={title:string;body:string;image:string;eyebrow:string};
export function HeroCarousel({slides,name,location,bn,demo}:{slides:Slide[];name:string;location:string;bn:boolean;demo:boolean}){
  const [index,setIndex]=useState(0);
  const slide=slides[index%slides.length],parts=slide.title.split('. ');
  const cycle=(delta:number)=>setIndex(n=>(n+delta+slides.length)%slides.length);
  return <section className="m-hero">
    <div key={slide.image+index} className="m-photo m-hero-photo"><Image src={slide.image} alt="Illustrative premium fuel station and vehicles" fill sizes="100vw" priority={index===0} unoptimized={slide.image.startsWith('/api/')}/></div>
    <div className="m-hero-overlay"/><div className="m-wrap m-hero-inner">
      <div className="m-hero-copy" key={index}><p className="m-kicker"><i/>{demo?(bn?'নমুনা আউটলেট':'Demonstration outlet'):slide.eyebrow}</p>
        <h1>{bn?<>{'আপনার যাত্রার'}<br/><em>{'শক্তি আমরা।'}</em></>:<><span>{parts[0]}{parts.length>1?'.':''}</span>{parts.length>1&&<em>{parts.slice(1).join('. ')}</em>}</>}</h1>
        <p>{bn?'মানসম্মত জ্বালানি ও সুবিধাজনক পরিষেবা।':slide.body}</p>
        <div className="m-actions"><Link href="/stations" className="m-btn">{bn?'স্টেশন খুঁজুন':'Find a station'} <span>↗</span></Link><Link href="/services" className="m-btn m-btn-outline">{bn?'পরিষেবাগুলি দেখুন':'Explore our services'} <span>↗</span></Link></div>
      </div>
      <div className="m-hero-caption"><span className="m-caption-line"/><div><strong>{name}</strong><span>{location}</span></div></div>
      <a href="#locator" className="m-scroll-indicator"><span/>Scroll to explore</a>
      {slides.length>1&&<div className="m-hero-controls"><button aria-label="Previous hero image" onClick={()=>cycle(-1)}>←</button><span aria-live="polite">{index+1} / {slides.length}</span><button aria-label="Next hero image" onClick={()=>cycle(1)}>→</button></div>}
    </div>
  </section>
}
export function PublicHeader({name}:{name:string}){
  const path=usePathname(),params=useSearchParams(),bn=params.get('lang')==='bn';
  const [open,setOpen]=useState(false),[scrolled,setScrolled]=useState(false);
  useEffect(()=>{const onScroll=()=>setScrolled(window.scrollY>30);onScroll();window.addEventListener('scroll',onScroll,{passive:true});return ()=>window.removeEventListener('scroll',onScroll)},[]);
  useEffect(()=>{if(!open)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('keydown',close);return ()=>document.removeEventListener('keydown',close)},[open]);
  const langs=['হোম','আমাদের সম্পর্কে','স্টেশন খুঁজুন','জ্বালানি ও পরিষেবা','অফার','ফ্র্যাঞ্চাইজি','মতামত','যোগাযোগ'];
  const to=(href:string)=>bn?href+'?lang=bn':href;
  return <header className={'m-header '+(scrolled||path!=='/'?'m-scrolled':'')+(open?' m-menu-open':'')}>
    <div className="m-header-inner">
      <Link className="m-logo" href={to('/')} onClick={()=>setOpen(false)} aria-label={name+' home'}>
        <span className="m-logo-icon" aria-hidden="true"><i/><i/><i/></span><span>{name==='Riverbend Fuel Station'?'RIVERBEND':name.toUpperCase()}<small>FUEL &amp; ENERGY</small></span>
      </Link>
      <nav className="m-nav" aria-label="Primary navigation">
        {nav.map(([href,label],i)=><Link key={href} href={to(href)} aria-current={href===path?'page':undefined} onClick={()=>setOpen(false)}>{bn?langs[i]:label}</Link>)}
      </nav>
      <div className="m-header-actions">
        <Link className="m-lang" href={path+(bn?'':'?lang=bn')} lang={bn?'en':'bn'}>{bn?'English':'বাংলা'}</Link>
        <Link className="m-header-cta" href={to('/stations')}>{bn?'নিকটস্থ স্টেশন':'Nearest station'} <span aria-hidden>↗</span></Link>
        <button className="m-menu" type="button" aria-expanded={open} aria-controls="mobile-menu" aria-label={open?'Close menu':'Open menu'} onClick={()=>setOpen(!open)}><span/><span/></button>
      </div>
    </div>
    {open&&<nav className="m-mobile-nav" id="mobile-menu" aria-label="Mobile navigation">{nav.map(([href,label],i)=><Link key={href} href={to(href)} onClick={()=>setOpen(false)}>{bn?langs[i]:label}</Link>)}<Link href="/login">Staff sign-in</Link></nav>}
  </header>
}
export function RevealMotion(){
  useEffect(()=>{
    const nodes=Array.from(document.querySelectorAll('.marketing [data-reveal]'));
    if(!('IntersectionObserver'in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){entry.target.classList.add('m-visible');observer.unobserve(entry.target)}}},{threshold:.08});
    nodes.forEach(node=>{node.classList.add('m-reveal');observer.observe(node)});
    return ()=>{observer.disconnect();nodes.forEach(node=>node.classList.remove('m-reveal','m-visible'))};
  },[]);
  return null;
}
export function Count({value}:{value:number}){
  const ref=useRef<HTMLSpanElement>(null),[count,setCount]=useState(value);
  useEffect(()=>{
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!ref.current)return;
    let frame=0;
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)return;observer.disconnect();const start=performance.now();const step=(now:number)=>{const p=Math.min(1,(now-start)/700);setCount(Math.round(value*(1-(1-p)**3)));if(p<1)frame=requestAnimationFrame(step)};frame=requestAnimationFrame(step)},{threshold:.2});
    observer.observe(ref.current);return ()=>{observer.disconnect();cancelAnimationFrame(frame)};
  },[value]);
  return <span ref={ref}>{count}</span>
}
function matches(s:Station,q:string,filters:string[]){
  const hay=[s.name,s.address,s.city,s.pin,...s.grades,...s.facilities].join(' ').toLowerCase();
  return q.trim().toLowerCase().split(/\s+/).filter(Boolean).every(word=>hay.includes(word))&&filters.every(f=>f==='24 hours'?/24\s*(hours|\/7)/i.test(s.hours):hay.includes(f.toLowerCase()));
}
function distance(a:{lat:number;lng:number},b:{lat:number;lng:number}){const r=(v:number)=>v*Math.PI/180;const x=Math.sin(r(b.lat-a.lat)/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(r(b.lng-a.lng)/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,x)))}
function direction(s:Station){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.lat!=null&&s.lng!=null?s.lat+','+s.lng:s.address+' '+s.city+' '+s.pin)}
export function StationFinder({stations,compact=false,initialQuery=''}:{stations:Station[];compact?:boolean;initialQuery?:string}){
  const [query,setQuery]=useState(initialQuery),[filters,setFilters]=useState<string[]>([]),[location,setLocation]=useState<{lat:number;lng:number}|null>(null),[radius,setRadius]=useState('all'),[notice,setNotice]=useState(''),[map,setMap]=useState(false),[limit,setLimit]=useState(compact?3:8),[selected,setSelected]=useState('');
  const visible=useMemo(()=>stations.filter(s=>matches(s,query,filters)).map(s=>({s,km:location&&s.lat!=null&&s.lng!=null?distance(location,{lat:s.lat,lng:s.lng}):null})).filter(x=>radius==='all'||!location||x.km!=null&&x.km<=Number(radius)).sort((a,b)=>(a.km??Infinity)-(b.km??Infinity)),[stations,query,filters,location,radius]);
  const filterNames=['Petrol','Diesel','Premium','EV charging','24 hours','Convenience store','Car wash','Air','Water','Restrooms'];
  const getLocation=()=>{if(!navigator.geolocation){setNotice('Location is unavailable. Search a city, locality or PIN code.');return;}setNotice('Requesting location…');navigator.geolocation.getCurrentPosition(p=>{setLocation({lat:p.coords.latitude,lng:p.coords.longitude});setNotice(stations.some(s=>s.lat!=null)?'Showing distance where verified station coordinates are available.':'No verified station coordinates are configured. Search by locality instead.');},()=>setNotice('Location permission unavailable. Search by locality or PIN code.'),{timeout:10000,maximumAge:60000});};
  const current=visible.find(x=>x.s.id===selected&&x.s.lat!=null)??visible.find(x=>x.s.lat!=null&&x.s.lng!=null);
  return <div className="m-finder">
    <div className="m-searchbar"><label><span className="m-sr">Search stations</span><input value={query} onChange={e=>{setQuery(e.target.value);setLimit(compact?3:8)}} placeholder="Enter city, locality, PIN or station name"/></label><button type="button" className="m-btn m-btn-dark" onClick={getLocation}>◎ Use my location</button><button type="button" className="m-btn" onClick={()=>document.getElementById('station-results')?.scrollIntoView({behavior:'smooth',block:'nearest'})}>Find stations <span>↗</span></button></div>
    <div className="m-filter-line">{(compact?filterNames.slice(0,5):filterNames).map(f=><button className={'m-filter '+(filters.includes(f)?'active':'')} type="button" aria-pressed={filters.includes(f)} key={f} onClick={()=>setFilters(old=>old.includes(f)?old.filter(v=>v!==f):[...old,f])}>{f}</button>)}
      {!compact&&<label className="m-radius">Radius <select value={radius} disabled={!location} onChange={e=>setRadius(e.target.value)}><option value="all">Any distance</option><option value="5">5 km</option><option value="25">25 km</option><option value="50">50 km</option></select></label>}</div>
    {notice&&<p className="m-help" role="status">{notice}</p>}
    <div className="m-results-head" id="station-results"><p>{visible.length} {visible.length===1?'station':'stations'} found</p><div className="m-toggle"><button className={!map?'active':''} aria-pressed={!map} onClick={()=>setMap(false)}>List</button><button className={map?'active':''} aria-pressed={map} onClick={()=>setMap(true)}>Map</button></div></div>
    {map&&<div className="m-map">{current&&current.s.lat!=null&&current.s.lng!=null?<iframe title={'Map of '+current.s.name} loading="lazy" src={'https://www.openstreetmap.org/export/embed.html?bbox='+[current.s.lng-.03,current.s.lat-.02,current.s.lng+.03,current.s.lat+.02].join(',')+'&layer=mapnik&marker='+current.s.lat+','+current.s.lng}/>:<p>Map coordinates have not been verified for these locations. Use the station list and directions links.</p>}</div>}
    {!visible.length?<p className="m-empty">No stations match your search. Try another locality or clear the filters.</p>:<div className="m-station-list">{visible.slice(0,limit).map(({s,km})=><article className="m-station-card" key={s.id}>
      <img src={s.image} alt={'Illustrative forecourt image for '+s.name} loading="lazy" width="720" height="400"/><div className="m-station-content"><span className="m-tag">{s.demo?'Demo location':s.type}</span><h3>{s.name}</h3><p>{s.address} · {s.city}{s.pin?' · '+s.pin:''}</p><p>{s.hours}{km!=null?' · '+km.toFixed(1)+' km':''}{s.phone?' · '+s.phone:''}</p><div className="m-tags">{[...s.grades,...s.facilities].map((v,i)=><span key={v+i}>{v}</span>)}</div><div className="m-card-actions">{!s.demo&&<a href={direction(s)} target="_blank" rel="noreferrer">Directions ↗</a>}{map&&s.lat!=null&&<button className="m-text-btn" onClick={()=>setSelected(s.id)}>Show on map</button>}<Link href={'/stations/'+s.slug}>View station ↗</Link></div></div>
    </article>)}</div>}
    {visible.length>limit&&<button className="m-btn m-btn-dark" onClick={()=>setLimit(n=>n+8)}>Load more stations</button>}
    {compact&&<Link className="m-link" href="/stations">View all stations ↗</Link>}
  </div>
}
export function TestimonialSlider({reviews}:{reviews:{id:string;title:string;body:string;rating:number;date:string;station:string;demo:boolean;image?:string}[]}){
  const [index,setIndex]=useState(0);const start=useRef<number|null>(null);
  if(!reviews.length)return <div className="m-review"><span className="m-quote">“</span><h3>Your experience matters.</h3><p>Published customer reviews will appear here once checked and approved.</p><Link className="m-btn" href="/feedback">Share your feedback ↗</Link></div>;
  const active=reviews[index%reviews.length];const go=(n:number)=>setIndex((index+n+reviews.length)%reviews.length);
  return <div className="m-review" onTouchStart={e=>{start.current=e.touches[0].clientX}} onTouchEnd={e=>{if(start.current!==null){const delta=e.changedTouches[0].clientX-start.current;if(Math.abs(delta)>45)go(delta<0?1:-1);start.current=null;}}}>
    <span className="m-quote">“</span><div key={active.id} className="m-review-enter" aria-live="polite">{active.demo&&<span className="m-tag">Demonstration review · fictional</span>}<p className="m-stars" aria-label={active.rating+' out of 5 stars'}>{'★'.repeat(active.rating)}{'☆'.repeat(5-active.rating)}</p><blockquote>{active.body}</blockquote><div className="m-review-person">{active.image&&<img src={active.image} alt="" width="58" height="58"/>}<div><strong>{active.title}</strong><p>{active.station} · {active.date}</p></div></div></div>
    {reviews.length>1&&<div className="m-review-controls"><button onClick={()=>go(-1)} aria-label="Previous review">←</button><span>{index+1} / {reviews.length}</span><button onClick={()=>go(1)} aria-label="Next review">→</button></div>}
  </div>
}
function Rating({name,label}:{name:string;label:string}){
  const [value,set]=useState(0);
  return <fieldset className="m-rating"><legend>{label}</legend><div>{[1,2,3,4,5].map(n=><label key={n} className={n<=value?'filled':''}><input required type="radio" name={'rating-'+name} value={n} onChange={()=>set(n)} checked={value===n}/><span aria-hidden>★</span><span className="m-sr">{n} star{n===1?'':'s'}</span></label>)}</div></fieldset>
}
const categories=['General feedback','Service complaint','Fuel quality concern','Staff behaviour','Cleanliness','Payment issue','Suggestion','Appreciation','Other'];
export function EnquiryForm({kind,stations,station='',bn=false,complaint=false}:{kind:'CONTACT'|'FEEDBACK'|'FRANCHISE';stations:Station[];station?:string;bn?:boolean;complaint?:boolean}){
  const [result,action,pending]=useActionState(submitWebsiteEnquiry,initial);
  const [category,setCategory]=useState(kind==='FEEDBACK'?(complaint?'Service complaint':'General feedback'):'General enquiry');
  return <form action={action} className="m-form">
    <input type="hidden" name="kind" value={kind}/><label className="m-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
    <div className="m-form-grid">
      <label>{bn?'নাম':'Full name'}<input name="name" autoComplete="name" required minLength={2} maxLength={200}/></label><label>Email address<input name="email" type="email" autoComplete="email" required maxLength={200}/></label>
      <label>Phone number<input name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={25}/></label>
      {kind!=='FRANCHISE'&&<label>Station {kind==='FEEDBACK'?'(required)':'(optional)'}<select name="station" defaultValue={station} required={kind==='FEEDBACK'}><option value="">Select a station</option>{stations.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      {kind==='FRANCHISE'?<><input type="hidden" name="category" value="Franchise enquiry"/><label>Company / business name<input name="company" maxLength={200}/></label><label>Preferred location<input name="location" required maxLength={200}/></label><label>Business experience<input name="experience" required maxLength={200}/></label><label>Land availability<select name="land"><option value="">Select</option><option>Owned</option><option>Leased</option><option>Seeking land</option></select></label><label>Proposed investment range (optional)<input name="investment" maxLength={200} placeholder="Your own estimate"/></label></>:<label>Enquiry category<select name="category" value={category} onChange={e=>setCategory(e.target.value)}>{(kind==='FEEDBACK'?categories:['General enquiry','Station information','Payment support','Business enquiry','Other']).map(v=><option key={v}>{v}</option>)}</select></label>}
      {kind==='FEEDBACK'&&<><label>Visit date<input name="visitDate" type="date"/></label><label>Visit time<input name="visitTime" type="time"/></label><div className="m-full m-ratings">{[['overall','Overall experience'],['fuel','Fuel service'],['staff','Staff behaviour'],['cleanliness','Cleanliness'],['facility','Facilities']].map(([name,label])=><Rating key={name} name={name} label={label}/>)}</div></>}
      <label className="m-full">Subject<input name="subject" required minLength={2} maxLength={200}/></label>
      <label className="m-full">{kind==='FEEDBACK'&&/complaint|concern|issue/i.test(category)?'Complaint details':kind==='FRANCHISE'?'Additional information':'Your message'}<textarea name="message" required minLength={5} maxLength={4000} rows={5}/></label>
      {kind==='FEEDBACK'&&<label className="m-full">Optional receipt or supporting image (2 MB max)<input name="attachment" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"/></label>}
    </div>
    <label className="m-consent"><input name="consent" type="checkbox" required/> I consent to processing my information for this enquiry as described in the <Link href="/privacy">privacy policy</Link>.</label>
    <button className="m-btn" disabled={pending}>{pending?'Sending…':kind==='FEEDBACK'?'Submit feedback':kind==='FRANCHISE'?'Send franchise enquiry':'Send enquiry'} ↗</button>
    {result.message&&<p role="status" className={'m-form-status '+(result.ok?'success':'error')}>{result.ok?'✓ ':''}{result.message}</p>}
  </form>
}
