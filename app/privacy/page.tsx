import { LegalPage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Privacy policy','Information about customer enquiry data.','/privacy')}
export default function Page(){return <LegalPage kind="privacy"/>}
