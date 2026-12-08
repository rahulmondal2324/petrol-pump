import { FeedbackPage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Feedback and complaints','Tell us about your station visit.','/feedback')}
export default async function Page({searchParams}:{searchParams:Promise<{station?:string;lang?:string;category?:string}>}){const q=await searchParams;return <FeedbackPage station={q.station??''} bn={q.lang==='bn'} complaint={q.category==='complaint'}/>}
