import { StationsPage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Station locator','Find stations by locality, PIN and facilities.','/stations')}
export default async function Page({searchParams}:{searchParams:Promise<{q?:string}>}){return <StationsPage query={(await searchParams).q??''}/>}
