import {WorkspaceReady} from '@/app/admin-loading-provider';
import Link from 'next/link';
import {LoginForm} from '../quick-forms';
import {Brand} from '../admin-ui';
import {currentUser,allowed} from '@/lib/auth';
import {redirect} from 'next/navigation';
export default async function LoginPage(){
 const user=await currentUser();if(user)redirect(allowed(user.roles,'reports')?'/admin':'/staff');
 return <main className="admin-login admin-theme"><section className="login-visual"><Link href="/"><Brand/></Link><div className="login-message"><p className="eyebrow">RAHUL POWER STATION / BUSINESS OPERATIONS / 03</p><h1>Powering the<br/>next <em>shift.</em></h1><p>One connected workspace for your forecourt, finance and customer operations.</p><div className="login-line"><span/> SECURE OPERATIONS CONSOLE</div></div><small>Rahul Power Station · Authorised personnel only</small></section><section className="login-auth"><div className="login-inner"><p className="eyebrow">STAFF ACCESS</p><h1>Welcome back.</h1><p className="muted">Sign in to your outlet workspace.</p><LoginForm/><div className="login-help"><strong>Having trouble signing in?</strong><p>Contact your authorised outlet administrator to recover access. Privileged live accounts require an authenticator code.</p><Link href="/">← Back to public website</Link></div></div></section><WorkspaceReady/></main>
}

