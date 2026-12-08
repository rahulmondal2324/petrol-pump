import { StationPage } from '../../marketing/pages';
import { publicMetadata } from '../../marketing/site';
import { siteData } from '@/lib/site-data';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const s=(await siteData()).stations.find(s=>s.slug===slug);return publicMetadata(s?.name??'Station',s?.description??'Station information','/stations/'+slug)}
export default async function Page({params}:{params:Promise<{slug:string}>}){return <StationPage slug={(await params).slug}/>}
