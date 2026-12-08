import { LegalPage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Terms and conditions','Website and offer information.','/terms')}
export default function Page(){return <LegalPage kind="terms"/>}
