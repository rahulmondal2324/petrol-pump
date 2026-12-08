'use client';
import {createContext,useActionState,useContext,useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {FuelGauge} from './fuel-gauge';
import {usePathname} from 'next/navigation';
import {finishOperation,registerOperation,isWorkspacePath,type LoadingOperation} from '@/lib/loading-state';
type Toast={id:number;ok:boolean;message:string};
type Result={ok:boolean;message:string};
type LoadingApi={ready:()=>void;register:(operation:LoadingOperation)=>void;finish:(id:string)=>void;notify:(ok:boolean,message:string)=>void;start:(message:string,options?:Pick<LoadingOperation,'progress'|'cancel'>)=>string};
const Feedback=createContext<LoadingApi|null>(null);
export function useLoading(){const ctx=useContext(Feedback);if(!ctx)throw new Error('Admin loading provider is missing');return ctx}
// Server actions/React transitions have no exposed AbortSignal. Keep their controls pending,
// but release the blocking overlay after a watchdog limit if confirmation never arrives.
export function useOperation(pending:boolean,result?:Result,message='Processing your request...'){
 const ctx=useLoading(),id=useId(),lastResult=useRef<Result|undefined>(undefined),latest=useRef(message),timedOut=useRef(false);
 latest.current=message;
 useEffect(()=>{
  if(!pending){timedOut.current=false;return}
  timedOut.current=false;ctx.register({id,message:latest.current});
  const watchdog=setTimeout(()=>{timedOut.current=true;ctx.finish(id);ctx.notify(false,'Confirmation is taking longer than expected. Check the record before retrying; the original request may still complete.')},120000);
  return()=>{clearTimeout(watchdog);ctx.finish(id)};
 },[ctx,id,pending]);
 useEffect(()=>{if(pending&&!timedOut.current)ctx.register({id,message})},[ctx,id,pending,message]);
 useEffect(()=>{if(!pending&&result?.message&&lastResult.current!==result){lastResult.current=result;ctx.notify(result.ok,result.message)}},[ctx,pending,result]);
}
// Keep ordinary action validation results and framework redirects intact; convert transport failures into actionable feedback.
type AdminActionResult=Result & {id?:string;errorsCsv?:string};
export function useAdminActionState(action:(prev:AdminActionResult,form:FormData)=>Promise<AdminActionResult>,initial:AdminActionResult){
 return useActionState(async(prev:AdminActionResult,form:FormData)=>{try{return await action(prev,form)}catch(error){if(typeof error==='object'&&error!==null&&'digest' in error&&typeof error.digest==='string'&&error.digest.startsWith('NEXT_REDIRECT;'))throw error;return {...initial,ok:false,message:'Server confirmation unavailable. Check your connection. For changes to records, verify the result before retrying.'}}},initial);
}
// These zero-markup lifecycle markers connect the server-rendered route to the persistent root overlay.
export function WorkspaceReady(){const api=useLoading();useLayoutEffect(()=>{api.ready()},[api]);return null}
export function WorkspacePending({message='Opening your secure workspace...'}:{message?:string}){
 const api=useLoading(),id=useId();useLayoutEffect(()=>{api.register({id,message,route:true});return()=>api.finish(id)},[api,id,message]);return null;
}
const bootOperation:LoadingOperation={id:'workspace-bootstrap',message:'Opening your secure workspace...',route:true};
const ENTER_DELAY=180,MIN_API_VISIBLE=160,EXIT_DURATION=240;
export function AdminProvider({children}:{children:React.ReactNode}){
 const path=usePathname();
 // usePathname is available during App Router SSR. Initial state is identical during hydration.
 const [bootstrap,setBootstrap]=useState(()=>isWorkspacePath(path));
 const [operations,setOperations]=useState<LoadingOperation[]>([]),[toasts,setToasts]=useState<Toast[]>([]);
 const [shown,setShown]=useState(bootstrap),[opaque,setOpaque]=useState(bootstrap),[closing,setClosing]=useState(false),[retained,setRetained]=useState<LoadingOperation>(bootOperation),counter=useRef(0),idCounter=useRef(0),shownAt=useRef(0);
 const api=useRef<LoadingApi>({ready:()=>setBootstrap(false),register:o=>setOperations(v=>registerOperation(v,o)),finish:id=>setOperations(v=>finishOperation(v,id)),notify:(ok,message)=>setToasts(v=>v.some(x=>x.message===message&&x.ok===ok)?v:[...v.slice(-4),{id:++counter.current,ok,message}]),start:(message,options)=>{const id='request-'+ ++idCounter.current;setOperations(v=>registerOperation(v,{id,message,...options}));return id}}).current;
 const routePending=operations.some(op=>op.route),immediate=bootstrap||routePending,active=bootstrap||operations.length>0,visible=shown||immediate,shield=opaque||immediate;
 const current=operations.findLast(op=>!op.route)??operations.at(-1)??(bootstrap?bootOperation:undefined);
 useLayoutEffect(()=>{if(current)setRetained(current)},[current]);
 useLayoutEffect(()=>{if(!isWorkspacePath(path))api.ready()},[api,path]);
 // Route fallback registration happens before a browser paint; never expose an empty Suspense shell.
 useLayoutEffect(()=>{if(immediate){if(!shown){shownAt.current=performance.now();setShown(true)}setOpaque(true)}if(active&&closing)setClosing(false)},[active,closing,immediate,shown]);
 useEffect(()=>{
  if(active){if(visible)return;const timer=setTimeout(()=>{shownAt.current=performance.now();setShown(true)},ENTER_DELAY);return()=>clearTimeout(timer)}
  if(!shown)return;
  if(closing){const timer=setTimeout(()=>{setShown(false);setOpaque(false);setClosing(false)},EXIT_DURATION);return()=>clearTimeout(timer)}
  const hold=opaque?0:Math.max(0,MIN_API_VISIBLE-(performance.now()-shownAt.current));const timer=setTimeout(()=>setClosing(true),hold);return()=>clearTimeout(timer);
 },[active,closing,opaque,shown,visible]);
 const display=current??retained;
 return <Feedback.Provider value={api}>{visible&&<FuelGauge operation={display} active={active} count={operations.length+(bootstrap&&!routePending?1:0)} bootstrap={shield} exiting={closing&&!active}/>}<div className="admin-provider-content" data-bootstrap-hidden={active&&shield?'true':undefined} data-bootstrap-reveal={visible&&shield&&!active?'true':undefined} inert={active&&visible} aria-busy={active||undefined}>{children}</div><div className="toast-stack" aria-live="polite">{!active&&!visible&&toasts.map(t=><ToastCard key={t.id} toast={t} dismiss={()=>setToasts(v=>v.filter(x=>x.id!==t.id))}/>)}</div></Feedback.Provider>
}
function ToastCard({toast,dismiss}:{toast:Toast;dismiss:()=>void}){
 const [paused,setPaused]=useState(false),[remaining,setRemaining]=useState(toast.ok?5000:9000);
 useEffect(()=>{if(paused)return;const timer=setInterval(()=>setRemaining(v=>Math.max(0,v-200)),200);return()=>clearInterval(timer)},[paused]);
 useEffect(()=>{if(remaining===0)dismiss()},[remaining,dismiss]);
 return <div className={'admin-toast '+(toast.ok?'success':'failure')} onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}><span className="toast-symbol">{toast.ok?'✓':'!'}</span><div><strong>{toast.ok?'Success':'Action needed'}</strong><p>{toast.message}</p></div><button type="button" onClick={dismiss} aria-label="Dismiss notification">x</button><i style={{width:(remaining/(toast.ok?5000:9000)*100)+'%'}}/></div>
}
