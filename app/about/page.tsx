import { AboutPage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('About us','Our story, purpose and values.','/about')}
export default AboutPage;
