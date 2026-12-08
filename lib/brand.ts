export const BRAND_NAME='Rahul Power Station';
export const BRAND_MARK='RAHUL POWER';
export const BRAND_TAGLINE='STATION';

/** Hide retired dealership-sales marketing without deleting historical records. */
export function retiredWebsiteContent(entry:{kind:string;slug:string;title?:string;data?:unknown}){
 const data=entry.data as {category?:unknown}|null|undefined;
 return /(^|-)franchise($|-)/i.test(entry.slug) ||
   (['faq','page'].includes(entry.kind) && /franchise/i.test(String(data?.category??'')+' '+(entry.title??'')));
}
export function stationOwnership(value:unknown){
 return typeof value==='string'&&value.trim()&&!/franchise/i.test(value)?value:'Owner-operated';
}
