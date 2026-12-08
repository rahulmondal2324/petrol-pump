import { ServicePage } from '../../marketing/pages';
import { publicMetadata,servicesFor } from '../../marketing/site';
import { siteData } from '@/lib/site-data';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const s=servicesFor(await siteData()).find(s=>s.slug===slug);return publicMetadata(s?.title??'Service',s?.body??'Station service','/services/'+slug)}
export default async function Page({params}:{params:Promise<{slug:string}>}){return <ServicePage slug={(await params).slug}/>}
