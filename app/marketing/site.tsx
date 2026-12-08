import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { siteData,imagePaths,safeImage,directions,publicText,stamp,type Entry,type SiteData,type Station } from '@/lib/site-data';
import { PublicHeader,RevealMotion,StationFinder,TestimonialSlider,HeroCarousel,Count } from './client';
import { FeedbackForm } from '../quick-forms';
import './marketing.css';

export type Lang={lang?:string};
export const tr=(bn:boolean,en:string,bengali:string)=>bn?bengali:en;
export function Photo({src,alt,priority=false,sizes='(max-width: 760px) 100vw, 50vw',className=''}:{src:string;alt:string;priority?:boolean;sizes?:string;className?:string}){
  return <div className={'m-photo '+className}><Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={src.startsWith('/api/')} /></div>
}
export function CTA({href,children,secondary=false}:{href:string;children:React.ReactNode;secondary?:boolean}){return <Link className={'m-btn'+(secondary?' m-btn-outline':'')} href={href}>{children}<span aria-hidden>↗</span></Link>}
export function Intro({eyebrow,title,body}:{eyebrow:string;title:string;body?:string}){return <div className="m-intro" data-reveal><p className="m-kicker"><i/>{eyebrow}</p><h2>{title}</h2>{body&&<p className="m-lead">{body}</p>}</div>}
const footerLinks=[['/','Home'],['/about','About us'],['/stations','Station locator'],['/services','Fuel and services'],['/offers','Offers and promotions'],['/franchise','Franchise opportunities'],['/feedback','Feedback and complaints'],['/contact','Contact us']];
export function Shell({data,children,bn=false}:{data:SiteData;children:React.ReactNode;bn?:boolean}){
  const station=data.stations[0];const social=[['Facebook',data.meta.socialFacebook],['Instagram',data.meta.socialInstagram],['LinkedIn',data.meta.socialLinkedIn]].filter((v):v is [string,string]=>typeof v[1]==='string'&&v[1].startsWith('https://'));
  return <div className="marketing" lang={bn?'bn':'en-IN'}><PublicHeader name={data.name}/><RevealMotion/><main id="main-content">{children}</main>
    <footer className="m-footer"><div className="m-wrap m-footer-grid">
      <div className="m-footer-brand"><Link href="/" className="m-logo"><span className="m-logo-icon"><i/><i/><i/></span><span>{data.demo?'RIVERBEND':data.name.toUpperCase()}<small>FUEL &amp; ENERGY</small></span></Link><p>{publicText(data.meta.footer)||'Fuel, service and a better stop on every journey.'}</p>{data.demo&&<p className="m-demo-note">Demonstration brand. AI-generated illustrative photography and synthetic outlet information.</p>}</div>
      <div><h3>Explore</h3>{footerLinks.slice(0,4).map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</div>
      <div><h3>Support</h3>{footerLinks.slice(4).map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</div>
      <div><h3>Contact</h3>{station&&<><p>{station.address}<br/>{station.city}</p><p>{station.hours}</p>{station.phone&&<a href={'tel:'+station.phone}>{station.phone}</a>}</>}{typeof data.meta.email==='string'&&data.meta.email&&<a href={'mailto:'+data.meta.email}>{data.meta.email}</a>}{social.map(([label,url])=><a key={label} href={url} rel="noreferrer" target="_blank">{label} ↗</a>)}<Link href="/login">Staff sign-in</Link></div>
    </div><div className="m-wrap m-footer-bottom"><span>© {new Date().getFullYear()} {data.name}</span><div><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms &amp; conditions</Link></div></div></footer>
  </div>
}
export function Hero({data,bn}:{data:SiteData;bn:boolean}){
  const slides=data.hero.length?data.hero.map(h=>({title:h.title,body:h.body,image:safeImage(h.image,imagePaths.bannerOne),eyebrow:publicText(h.data.eyebrow)||'Fuel & energy'})):[{title:'Fuel your journey. Power your everyday.',body:'Discover quality fuels, helpful service and convenient locations designed to keep you moving.',image:imagePaths.bannerOne,eyebrow:'Fuel & energy'}];
  const affiliation=(data.root?.settings as {authorisedBrand?:boolean}|undefined)?.authorisedBrand?data.root?.omc:'';
  return <HeroCarousel slides={slides} name={data.name} location={[data.stations[0]?.city||'West Bengal',data.stations[0]?.hours||'Fuel & services',affiliation].filter(Boolean).join(' · ')} bn={bn} demo={data.demo}/>
}
export function PageHero({title,body,image,eyebrow='Forecourt'}:{title:string;body?:string;image:string;eyebrow?:string}){
  return <section className="m-page-hero"><Photo src={image} alt="Illustrative modern energy station photography" priority sizes="100vw"/><div className="m-hero-overlay"/><div className="m-wrap"><p className="m-kicker"><i/>{eyebrow}</p><h1>{title}</h1>{body&&<p>{body}</p>}</div></section>
}
export function PriceBoard({station,bn=false}:{station?:Station;bn?:boolean}){
  return <section className="m-priceboard"><div className="m-wrap m-price-inner"><div><p className="m-kicker"><i/>{tr(bn,'Station-specific pricing','স্টেশনের মূল্য')}</p><h2>{tr(bn,'Verified fuel prices','আজকের যাচাইকৃত জ্বালানির দাম')}</h2><p>{station?.name??'Station not selected'}</p>{station?.demo&&<p className="m-demo-note">Synthetic prices for demonstration.</p>}</div><div className="m-price-grid">
    {station?.priceRows.length?station.priceRows.map(p=><article className="m-price" key={p.name}><h3>{bn?p.nameBn:p.name}</h3>{p.rate?<><strong>{p.rate}</strong><span>/ litre</span><small>Effective {p.effective}<br/>Verified {p.verified}</small></>:<p>{tr(bn,"Today's verified rate is unavailable.",'আজকের যাচাইকৃত দাম উপলব্ধ নয়।')}</p>}</article>):<p>Verified station prices are not available.</p>}
    </div></div></section>
}
const fallbackServices=[
  {slug:'petrol',title:'Regular petrol',body:'Check station availability and current verified rates.',image:imagePaths.petrol,token:'Petrol'},
  {slug:'diesel',title:'Diesel',body:'Plan your next stop for diesel and everyday vehicle needs.',image:imagePaths.diesel,token:'Diesel'},
  {slug:'air-water',title:'Air & water facilities',body:'Check local facilities to help you prepare for the next part of your journey.',image:imagePaths.air,token:'Air'}
];
export function servicesFor(data:SiteData){
  if(data.services.length)return data.services.map(e=>({slug:e.slug,title:e.title,body:e.body,image:safeImage(e.image,imagePaths.petrol),token:publicText(e.data.category)||e.title}));
  const available=data.stations.flatMap(s=>[...s.facilities,...s.grades]).join(' ').toLowerCase();
  return fallbackServices.filter(s=>available.includes(s.token.toLowerCase()));
}
export function ServiceList({data}:{data:SiteData}){
  const services=servicesFor(data);
  return <div className="m-service-grid">{services.length?services.map(s=><Link className="m-service" href={'/services/'+s.slug} key={s.slug}><Photo src={s.image} alt={'Illustrative '+s.title+' service'}/><div><h3>{s.title}</h3><p>{s.body}</p><span>Explore service ↗</span></div></Link>):<p>No published services. Check the station directory for availability.</p>}</div>
}
export function Offers({offers}:{offers:Entry[]}){
  return offers.length?<div className="m-offer-grid">{offers.map(e=><article className="m-offer" key={e.id}><Photo src={safeImage(e.image,imagePaths.offer)} alt="Illustrative automotive promotion"/><div><p className="m-kicker"><i/>{publicText(e.data.category)||'Special offer'}</p><h3>{e.title}</h3><strong>{publicText(e.data.benefit)}</strong><p>{e.body}</p><small>Valid until {e.endsAt?stamp(e.endsAt):'See terms'}</small><CTA href={'/offers/'+e.slug}>View offer</CTA></div></article>)}</div>:<div className="m-offer m-offer-empty"><Photo src={imagePaths.offer} alt="Illustrative orange automotive promotional photograph"/><div><p className="m-kicker"><i/>Offers &amp; rewards</p><h3>Good things are worth the stop.</h3><p>There are no active published promotions right now. Check back for approved offers and participating locations.</p><CTA href="/offers">Explore offers</CTA></div></div>
}
const fallbackFaq=[['How can I find my nearest petrol station?','Search the directory by station name, locality, city or PIN code. Where verified coordinates are available, enable location access to sort by distance.'],['What fuel types are available?','Fuel availability differs by station. Select a station to view its listed grades and verified prices.'],['Are all stations open 24 hours?','Check the individual location for its published opening hours.'],['How can I report a service-related issue?','Use the customer feedback form and include the station, visit time and details.'],['How do I find current promotions?','Visit Offers to see published promotions within their approved dates and terms.'],['How can I apply for a franchise?','Use the franchise enquiry form to share your preferred region and business experience.'],['Which payment methods are accepted?','Ask the station about its accepted tenders before refuelling.']];
export function FAQs({entries}:{entries:Entry[]}){
  const items=entries.length?entries.map(e=>[e.title,e.body]):fallbackFaq;
  return <div className="m-faq">{items.map(([q,a],i)=><details key={q}><summary><span className="m-faq-number">{String(i+1).padStart(2,'0')}</span>{q}<span className="m-faq-icon" aria-hidden>+</span></summary><p>{a}</p></details>)}</div>
}
export function Closing(){return <section className="m-closing"><Photo src={imagePaths.night} alt="Illuminated station at night" sizes="100vw"/><div className="m-hero-overlay"/><div className="m-wrap" data-reveal><p className="m-kicker"><i/>Your next stop</p><h2>Wherever life takes you,<br/> keep moving.</h2><div className="m-actions"><CTA href="/stations">Find your nearest station</CTA><CTA href="/contact" secondary>Contact us</CTA></div></div></section>}
export async function Homepage({bn}:{bn:boolean}){
  const data=await siteData(),about=data.about[0],safety=data.safety[0];
  const selected=data.stations.filter(s=>s.featured),featured=selected.length?selected:data.stations.slice(0,3);
  const content=(slug:string)=>data.pages.find(e=>e.slug==="home-"+slug);
  const copy=(slug:string,title:string)=>content(slug)?.title||title;
  const reviews=data.testimonials.filter(e=>data.demo||e.data.verified===true&&e.data.demo!==true).map(e=>({id:e.id,title:e.title,body:e.body,rating:Number(e.data.rating)||5,date:publicText(e.data.reviewDate),station:publicText(e.data.station),demo:e.data.demo===true,image:e.image?safeImage(e.image,imagePaths.staff):undefined}));
  return <Shell data={data} bn={bn}><Hero data={data} bn={bn}/>
    <section id="locator" className="m-locator-section"><div className="m-wrap"><div className="m-section-heading"><Intro eyebrow="Station network" title={tr(bn,'Your next stop starts here.','আপনার পরবর্তী স্টেশন খুঁজুন।')} body="Search our locations and discover what is available before you travel."/><Link className="m-link" href="/stations">Explore network ↗</Link></div><StationFinder stations={data.stations} compact/></div></section>
    <section className="m-wrap m-section m-split"><div className="m-split-photo" data-reveal><Photo src={safeImage(about?.image,imagePaths.story)} alt="Illustrative station architecture at sunrise"/><div className="m-image-label">Designed around the journey.</div></div><div className="m-split-copy" data-reveal><p className="m-kicker"><i/>Our story</p><h2>{about?.title||'More than a place to refuel.'}</h2><p>{about?.body||'A better journey starts with a dependable stop. Our focus is clear information, helpful service and convenient facilities for motorists.'}</p><div className="m-stat"><strong><Count value={data.stations.length}/></strong><span>Listed {data.stations.length===1?'location':'locations'}<br/>{data.demo?'Demonstration network':'Current directory'}</span></div><CTA href="/about">Discover our story</CTA></div></section>
    <section className="m-dark m-section"><div className="m-wrap"><div className="m-section-heading"><Intro eyebrow="Fuel & services" title={copy("services","Every journey has different needs.")} body="Explore fuel grades and facilities published for our stations."/><Link className="m-link" href="/services">All services ↗</Link></div><ServiceList data={data}/></div></section>
    <section className="m-wrap m-section" data-reveal><Intro eyebrow="Offers & rewards" title={copy("offers","Make every stop count.")}/><Offers offers={data.offers}/></section>
    <section className="m-why m-section"><div className="m-wrap m-split"><div data-reveal><p className="m-kicker"><i/>The difference</p><h2>{copy("why","Built around the road ahead.")}</h2><div className="m-values">{[['01','Clear information','Verified price advice and location-specific fuel details.'],['02','A convenient stop','Check opening hours and facilities before setting out.'],['03','Customer-first service','Tell us about your experience and track your enquiry reference.']].map(([n,t,b])=><div key={t}><span>{n}</span><div><h3>{t}</h3><p>{b}</p></div></div>)}</div></div><Photo src={imagePaths.staff} alt="Illustrative uniformed station attendant greeting a customer"/></div></section>
    <section className="m-wrap m-section"><div className="m-section-heading"><Intro eyebrow="Featured locations" title={copy("featured","Find a familiar stop.")}/><Link className="m-link" href="/stations">View all stations ↗</Link></div><div className="m-featured">{featured.slice(0,3).map(s=><article key={s.id}><Photo src={s.image} alt={'Illustrative station for '+s.name}/><div><span className="m-tag">{s.demo?'Demo location':s.type}</span><h3>{s.name}</h3><p>{s.address} · {s.hours}</p><p>{s.grades.join(' · ')}{s.facilities.length?' · '+s.facilities.join(' · '):''}</p><div className="m-actions"><CTA href={'/stations/'+s.slug}>View station</CTA>{!s.demo&&<a className="m-link" href={directions(s)} target="_blank" rel="noreferrer">Get directions ↗</a>}</div></div></article>)}</div></section>
    <PriceBoard station={data.stations[0]} bn={bn}/>
    <section className="m-wrap m-section m-review-section"><div><Intro eyebrow="Customer voices" title={copy("reviews","The journey is yours.")} body="Tell us how your visit went."/></div><TestimonialSlider reviews={reviews}/></section>
    <section className="m-franchise m-section"><div className="m-wrap m-split"><div data-reveal><p className="m-kicker"><i/>Business partnership</p><h2>{copy("franchise","Drive growth. Together.")}</h2><p>Interested in a future fuel station partnership? Share your proposed location and business experience so the team can consider your enquiry.</p><CTA href="/franchise">Become a franchise partner</CTA></div><Photo src={imagePaths.partner} alt="Illustrative business partners reviewing a station development plan"/></div></section>
    <section className="m-wrap m-section m-split"><Photo src={safeImage(safety?.image,imagePaths.delivery)} alt="Illustrative fuel delivery infrastructure"/><div data-reveal><p className="m-kicker"><i/>Safety & responsibility</p><h2>{safety?.title||'Responsibility at every stop.'}</h2><p>{safety?.body||'Safety and responsible service matter to every journey. Specific certification, environmental and infrastructure achievements will be published after verification.'}</p><CTA href="/about">Learn about our approach</CTA></div></section>
    <section className="m-feedback-strip"><div className="m-wrap"><div><p className="m-kicker"><i/>Customer feedback</p><h2>{copy("feedback","Your experience fuels our improvement.")}</h2></div><div className="m-actions"><CTA href="/feedback">Share feedback</CTA><CTA href="/feedback?category=complaint" secondary>Report an issue</CTA><CTA href="/contact" secondary>Contact our team</CTA></div></div></section>
    <section className="m-wrap m-section m-faq-layout"><Intro eyebrow="Helpful information" title={copy("faq","Questions before you go?")}/><FAQs entries={data.faqs}/></section>
    <section className="m-wrap m-section m-quick-feedback"><Intro eyebrow="Quick feedback" title={tr(bn,'Send us a quick note','মতামত')}/><FeedbackForm bn={bn}/></section><Closing/>
  </Shell>
}
export async function publicMetadata(title:string,description:string,path:string):Promise<Metadata>{
  const data=await siteData().catch(()=>null);
  const entry=path==='/'?data?.settings:data?.pages.find(e=>e.slug===path.replace(/^\//,''));
  const seoTitle=publicText(entry?.data.seoTitle)||title,seoDescription=publicText(entry?.data.seoDescription)||description;
  const base=process.env.PUBLIC_SITE_URL;
  const canonical=base?new URL(path,base).toString():undefined;
  return {title:seoTitle,description:seoDescription,robots:data?.demo?{index:false,follow:false}:undefined,alternates:canonical?{canonical}:undefined,openGraph:{title:seoTitle,description:seoDescription,type:'website',...(canonical?{url:canonical,images:[new URL(imagePaths.hero,base).toString()]}:{})},twitter:{card:'summary_large_image',title:seoTitle,description:seoDescription}};
}
