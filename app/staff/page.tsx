import {AdminLink as Link} from '@/app/admin-link';
import { allowed, requireUser } from '@/lib/auth';
import { localInput, localPeriod } from '@/lib/calc';
import { forms, staffKinds } from '@/lib/forms';
import { sources } from '@/lib/read';
import { states } from '@/lib/posting';
import { EntryForm } from '../entry-form';
import { Workspace } from '../workspace';

export default async function Staff({searchParams}:{searchParams:Promise<{action?:string;lang?:string}>}){
  const user=await requireUser();
  const params=await searchParams, bn=params.lang==='bn';
  const kinds=staffKinds.filter(k=>allowed(user.roles,states[k]));
  const selected=kinds.find(k=>k===params.action);
  const options=selected?await sources(user):{};
  const date=localPeriod(new Date(),user.outlet.cutoff);
  return <Workspace user={user} section="staff">
    <div lang={bn?'bn':'en-IN'}><div className="heading"><div><p className="eyebrow">{date} · IST</p><h1>{bn?'কর্মীদের কাজের পাতা':'Staff workspace'}</h1></div>
      <Link href={'/staff?'+new URLSearchParams({...selected?{action:selected}:{},lang:bn?'en':'bn'})}>{bn?'English':'বাংলা'}</Link></div>
    {!user.outlet.active&&<p className="notice">The owner must approve opening balances before trading.</p>}
    <div className="staff-grid">{kinds.map(kind=><Link key={kind} className={'panel action-tile'+(kind===selected?' selected':'')} href={'/staff?'+new URLSearchParams({action:kind,lang:bn?'bn':'en'})}>{bn?forms[kind].bn??forms[kind].title:forms[kind].title}</Link>)}</div>
    {selected&&<section className="panel entry"><h2>{bn?forms[selected].bn??forms[selected].title:forms[selected].title}</h2>
      {options.openShifts?.length===0&&<p className="muted">{bn?'কোনও খোলা শিফট নেই।':'No shift is open.'}</p>}
      <EntryForm key={selected} kind={selected} sources={options} defaultTime={localInput()} date={date} outlet={user.outlet.name} storage={user.outletId+':'+user.id}/>
    </section>}
    {!kinds.length&&<p className="notice">{bn?'শিফট নথিভুক্ত করার অনুমতি নেই।':'Your roles do not include shift posting.'}</p>}</div>
  </Workspace>;
}
