import {WorkspaceReady} from '@/app/admin-loading-provider';
import Link from 'next/link';
import './marketing/marketing.css';
export default function NotFound(){return <main className="marketing"><div className="m-wrap m-404"><p className="m-kicker"><i/>Page not found</p><h1>Let's get you back on track.</h1><p>The page you're looking for is unavailable.</p><div className="m-actions"><Link className="m-btn" href="/">Back to home ↗</Link><Link className="m-btn m-btn-dark" href="/stations">Find a station ↗</Link></div></div><WorkspaceReady/></main>}
