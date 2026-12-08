import { OffersPage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Offers and promotions','View current published promotions.','/offers')}
export default async function Page({searchParams}:{searchParams:Promise<{category?:string;station?:string}>}){const q=await searchParams;return <OffersPage category={q.category??''} station={q.station??''}/>}
