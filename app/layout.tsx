import type { Metadata } from 'next';
import './styles.css';
import './admin.css';
import {AdminProvider} from './admin-loading-provider';
import {fuelLoaderStyles} from './fuel-loader-styles';

export const metadata: Metadata = { title: {default:'Rahul Power Station',template:'%s · Rahul Power Station'}, description:'Retail fuel outlet and dealership operations' };
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en-IN"><head><style id="forecourt-critical-loader" dangerouslySetInnerHTML={{__html:fuelLoaderStyles}}/></head><body><AdminProvider>{children}</AdminProvider></body></html>;
}
