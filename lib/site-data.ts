import { database, demoMode } from './db.ts';
import { inr, publicWindow } from './calc.ts';
import {BRAND_NAME,retiredWebsiteContent,stationOwnership} from './brand.ts';

export const imagePaths={
  bannerOne:'/marketing/banner-1.webp', bannerTwo:'/marketing/banner-2.webp',
  hero:'/marketing/hero.webp', story:'/marketing/story.webp', petrol:'/marketing/petrol.webp', diesel:'/marketing/diesel.webp',
  ev:'/marketing/ev.webp', store:'/marketing/store.webp', wash:'/marketing/wash.webp', air:'/marketing/air.webp',
  night:'/marketing/night.webp', delivery:'/marketing/delivery.webp', staff:'/marketing/staff.webp',
  offer:'/marketing/offer.webp', exterior:'/marketing/exterior.webp'
};
export const entryTypes=['settings','hero','about','service','station','offer','testimonial','faq','safety','page'] as const;
export type SiteKind=typeof entryTypes[number];
export type Entry={id:string;kind:string;slug:string;title:string;body:string;image:string|null;data:Record<string, unknown>;startsAt:Date|null;endsAt:Date|null;published:boolean;sortOrder:number};
export type Station={id:string;slug:string;name:string;address:string;city:string;pin:string;hours:string;phone:string;type:string;facilities:string[];grades:string[];image:string;lat:number|null;lng:number|null;demo:boolean;featured:boolean;description:string;priceRows:PriceRow[]};
type PriceRow={name:string;nameBn:string;rate:string|null;effective:string|null;verified:string|null};
const asText=(v:unknown)=>typeof v==='string'?v:'';
export const list=(v:unknown)=>Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):typeof v==='string'?v.split(',').map(x=>x.trim()).filter(Boolean):[];
const coordinate=(v:unknown,limit:number)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=limit?v:null;
const slugify=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const stamp=(date:Date|string)=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(date));
export function activeOffer(entry:{published:boolean;startsAt:Date|null;endsAt:Date|null},now=new Date()){
  return entry.published&&(!entry.startsAt||entry.startsAt<=now)&&(!entry.endsAt||entry.endsAt>now);
}
export function safeImage(image:string|null|undefined,fallback:string){
  return image&&(/^\/marketing\/[a-z0-9-]+\.webp$/.test(image)||/^\/api\/website\/media\/[0-9a-f-]{36}$/.test(image))?image:fallback;
}
export async function siteData(){
  const now=new Date();
  const outlets=await database().outlet.findMany({where:{active:true,demo:demoMode()},orderBy:{id:'asc'},select:{
    id:true,name:true,address:true,district:true,phone:true,hours:true,omc:true,demo:true,priceCutoff:true,settings:true,
    products:{where:{fuel:true},select:{name:true,nameBn:true,code:true,prices:{where:{effective:{lte:now},OR:[{until:null},{until:{gt:now}}]},orderBy:{effective:'desc'},take:1,select:{rate:true,effective:true,verified:true}}}},
    websiteEntries:{where:{published:true},orderBy:[{sortOrder:'asc'},{title:'asc'}]}
  }}).catch(()=>[]);
  const root=outlets[0];
  const entries:Entry[]=(root?.websiteEntries??[]).filter(e=>!retiredWebsiteContent(e)).map(e=>({...e,data:e.data as Record<string,unknown>}));
  const get=(kind:string)=>entries.filter(e=>e.kind===kind);
  const settings=get('settings')[0];
  const meta=settings?.data??{};
  const stations:Station[]=outlets.flatMap(outlet=>{
    const settings=outlet.settings as {facilities?:string;authorisedBrand?:boolean};
    const directory=outlet.websiteEntries.filter(e=>e.kind==='station');
    const primary=directory.find(e=>e.slug==='main');
    const p=primary?.data as Record<string,unknown>|undefined;
    const baseSlug=slugify(outlet.name)||'station';
    const real:Station={id:outlet.id,slug:baseSlug+'-'+outlet.id.slice(0,8),name:outlet.name,address:outlet.address,city:outlet.district,pin:asText(p?.pin),hours:outlet.hours,
      phone:outlet.demo?'':outlet.phone,type:stationOwnership(p?.type),facilities:list(p?.facilities??settings?.facilities),grades:outlet.products.map(v=>v.name),
      image:safeImage(primary?.image,imagePaths.exterior),lat:coordinate(p?.lat,90),lng:coordinate(p?.lng,180),demo:outlet.demo,featured:p?.featured===true,
      description:primary?.body??'Check this location for its available fuel and facilities.',
      priceRows:outlet.products.map(product=>{
        const v=product.prices[0],valid=v&&v.effective>=publicWindow(now,outlet.priceCutoff)&&v.verified<=now;
        return {name:product.name,nameBn:product.nameBn,rate:valid?inr(v.rate.toString()):null,effective:valid?stamp(v.effective):null,verified:valid?stamp(v.verified):null};
      })};
    const extra:Station[]=directory.filter(e=>e.slug!=='main').map(e=>{
      const d=e.data as Record<string,unknown>;
      return {id:e.id,slug:e.slug,name:e.title,address:asText(d.address),city:asText(d.city),pin:asText(d.pin),hours:asText(d.hours),phone:outlet.demo?'':asText(d.phone),
        type:stationOwnership(d.type),facilities:list(d.facilities),grades:list(d.grades),image:safeImage(e.image,imagePaths.exterior),
        lat:coordinate(d.lat,90),lng:coordinate(d.lng,180),demo:outlet.demo,featured:d.featured===true,description:e.body,priceRows:[]};
    });
    return [real,...extra];
  });
  return {name:BRAND_NAME,demo:root?.demo??false,root,stations,meta,settings,hero:get('hero'),about:get('about'),services:get('service'),offers:get('offer').filter(e=>activeOffer(e,now)),testimonials:get('testimonial'),faqs:get('faq'),safety:get('safety'),pages:get('page')};
}
export type SiteData=Awaited<ReturnType<typeof siteData>>;
export function stationMatches(station:Station,query:string,filters:string[]){
  const hay=[station.name,station.address,station.city,station.pin,...station.grades,...station.facilities].join(' ').toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean).every(q=>hay.includes(q))&&filters.every(filter=>
    filter==='24 hours'?/24\s*(hours|\/7)/i.test(station.hours):hay.includes(filter.toLowerCase()));
}
export function distanceKm(a:{lat:number;lng:number},b:{lat:number;lng:number}){
  const rad=(v:number)=>v*Math.PI/180;
  const x=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lng-a.lng)/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,x)));
}
export function directions(station:Station){
  const target=station.lat!=null&&station.lng!=null?station.lat+','+station.lng:station.address+' '+station.city+' '+station.pin;
  return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(target);
}
export const publicText=asText;
