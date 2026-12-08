import {WorkspaceReady} from '@/app/admin-loading-provider';
import {Brand} from '../admin-ui';import {RecoveryForm} from '../recovery-form';import Link from 'next/link';
export default function Page(){return <main className="admin-login admin-theme"><section className="login-visual"><Link href="/"><Brand/></Link><div className="login-message"><h1>Secure <em>access.</em></h1><p>Recover your authorised workspace account.</p></div></section><section className="login-auth"><div className="login-inner"><p className="eyebrow">Account recovery</p><h1>Forgot password?</h1><p className="muted">Enter your account email. Demo accounts require administrator assistance.</p><RecoveryForm/></div></section><WorkspaceReady/></main>}

