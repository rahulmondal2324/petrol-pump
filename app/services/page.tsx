import { ServicesPage } from '../marketing/pages';
import { publicMetadata } from '../marketing/site';
export const dynamic='force-dynamic';
export async function generateMetadata(){return publicMetadata('Fuel and services','Explore fuels and station facilities.','/services')}
export default ServicesPage;
