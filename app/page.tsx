import { Homepage,publicMetadata } from './marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Fuel your journey','Find fuel, stations, services and customer support.','/')}
export default async function Home({searchParams}:{searchParams:Promise<{lang?:string}>}){
  return <Homepage bn={(await searchParams).lang==='bn'}/>;
}
