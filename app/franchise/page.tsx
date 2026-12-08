import { FranchisePage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Franchise opportunities','Enquire about potential business partnership opportunities.','/franchise')}
export default FranchisePage;
