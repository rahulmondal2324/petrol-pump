'use client';
import {WorkspaceReady} from '@/app/admin-loading-provider';
import {Brand} from '@/app/admin-brand';
import Link from 'next/link';
export default function ErrorPage(){return <main className="admin-theme admin-error"><section className="admin-error-card" role="alert"><Brand/><p className="admin-error-kicker">SECURE WORKSPACE / CONNECTION CHECK</p><h1>Workspace temporarily unavailable</h1><p>We couldn't load this page. Your existing records remain safe. Check your connection and try again.</p><div className="admin-error-actions"><button onClick={()=>window.location.reload()}>Try again</button><Link href="/admin">Return to overview</Link></div></section><WorkspaceReady/></main>}
