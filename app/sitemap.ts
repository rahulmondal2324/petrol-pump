import type { MetadataRoute } from 'next';
import { siteData } from '@/lib/site-data';
import { servicesFor } from './marketing/site';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const base=process.env.PUBLIC_SITE_URL;if(!base)return [];
  const data=await siteData();if(data.demo)return [];
  const paths=['/','/about','/stations','/services','/offers','/contact','/feedback','/franchise','/privacy','/terms',...data.stations.map(s=>'/stations/'+s.slug),...servicesFor(data).map(s=>'/services/'+s.slug),...data.offers.map(e=>'/offers/'+e.slug)];
  return paths.map(path=>({url:new URL(path,base).toString()}));
}
