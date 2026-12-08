import { OfferPage } from '../../marketing/pages';
import { publicMetadata } from '../../marketing/site';
import { siteData } from '@/lib/site-data';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const e=(await siteData()).offers.find(s=>s.slug===slug);return publicMetadata(e?.title??'Promotion',e?.body??'Promotion details','/offers/'+slug)}
export default async function Page({params}:{params:Promise<{slug:string}>}){return <OfferPage slug={(await params).slug}/>}
