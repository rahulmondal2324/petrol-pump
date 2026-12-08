import { ContactPage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Contact us','Contact the outlet or send an enquiry.','/contact')}
export default ContactPage;
