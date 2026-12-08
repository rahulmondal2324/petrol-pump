'use client';
import {useEffect,useId,useRef} from 'react';
import {Brand} from './admin-brand';
import type {LoadingOperation} from '@/lib/loading-state';

export function FuelGauge({operation,active,count,bootstrap=false,exiting=!active}:{operation:LoadingOperation;active:boolean;count:number;bootstrap?:boolean;exiting?:boolean}){
 const id=useId(),dialog=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!active)return;const previous=document.activeElement as HTMLElement|null;dialog.current?.focus({preventScroll:true});return()=>{if(previous?.isConnected&&!previous.matches(':disabled'))previous.focus({preventScroll:true})}},[active]);
 const ticks=Array.from({length:21},(_,i)=>{const a=Math.PI+i*Math.PI/20,outer=109,inner=i%5===0?91:101;return {x1:(160+inner*Math.cos(a)).toFixed(4),y1:(139+inner*Math.sin(a)).toFixed(4),x2:(160+outer*Math.cos(a)).toFixed(4),y2:(139+outer*Math.sin(a)).toFixed(4),major:i%5===0}});
 const progress=operation.progress;
 return <div className={'admin-loading fuel-overlay '+(bootstrap?'fuel-overlay-bootstrap ':'')+(exiting?'fuel-overlay-exit':'')} data-testid="fuel-loader" role="dialog" aria-modal={active||undefined} aria-label="Workspace loading" aria-hidden={!active||undefined} ref={dialog} tabIndex={-1}>
  <section className="fuel-loader-card">
   <div className="fuel-loader-brand"><Brand/><span className="fuel-loader-edition">OPERATIONS SYSTEM / 03.1</span></div>
   <div className="fuel-instrument">
    <svg viewBox="0 0 320 190" className="fuel-gauge-svg" aria-hidden="true" focusable="false">
     <defs><linearGradient id={id+'-arc'} x1="0%" x2="100%"><stop offset="0%" stopColor="#ff641f"/><stop offset="50%" stopColor="#ffad3c"/><stop offset="100%" stopColor="#ffe0a1"/></linearGradient><linearGradient id={id+'-needle'} x1="0%" x2="100%"><stop stopColor="#ff641f"/><stop offset="1" stopColor="#fff3ce"/></linearGradient></defs>
     <path d="M30 139 A130 130 0 0 1 290 139" fill="none" stroke="#354354" strokeWidth="1.5"/>
     <path d="M42 139 A118 118 0 0 1 278 139" fill="none" stroke="#273547" strokeWidth="9" strokeLinecap="round"/>
     <path d="M42 139 A118 118 0 0 1 278 139" fill="none" stroke={`url(#${id}-arc)`} strokeWidth="5" strokeLinecap="round" className="fuel-lit-arc"/>
     {ticks.map((t,i)=><line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={t.major?'#ffd28a':'#adb9c6'} strokeWidth={t.major?2.8:1.3} strokeLinecap="round" opacity={t.major?1:.62}/>)}
     <text x="38" y="163" className="fuel-gauge-letter">E</text><text x="282" y="163" className="fuel-gauge-letter">F</text><text x="160" y="53" className="fuel-gauge-half">1/2</text>
     <g className="fuel-needle"><path d="M155 139 L160 55 L165 139 Z" fill={`url(#${id}-needle)`}/><path d="M160 139 L160 62" stroke="#fff4d3" strokeWidth="1"/></g>
     <circle cx="160" cy="139" r="10" fill="#1b2939" stroke="#ffb35c" strokeWidth="2"/><circle cx="160" cy="139" r="4" fill="#ff641f"/>
     <g transform="translate(148 155)" fill="none" stroke="#ffae55" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 24V2h13v22M0 24h17M4 5h9v8H4zM15 15h2.5a2 2 0 0 1 2 2v4a2 2 0 0 0 4 0V9l-4-4M21 7v5h2.5"/></g>
    </svg>
   </div>
   <div className="fuel-loader-status" aria-live="polite" aria-atomic="true"><span className="fuel-loader-kicker"><i/> WORKSPACE IN MOTION</span><strong>{operation.message}</strong><small>{count>1?`${count} operations in progress`:'Connecting securely to your workspace'}</small></div>
   <div className="fuel-progress" role="progressbar" aria-label="Request progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span className={progress===undefined?'indeterminate':'determinate'} style={progress===undefined?undefined:{width:`${progress}%`}}/></div>
   <div className="fuel-loader-foot"><span>{progress===undefined?'PLEASE WAIT':`${progress}% RECEIVED`}</span><span>RAHUL POWER SECURE SYSTEM</span></div>
   {bootstrap&&<div className="fuel-bootstrap-help"><strong>Workspace temporarily unavailable</strong><small>Loading is taking longer than expected. Check your connection and try again.</small><a href="">Reload workspace</a></div>}{active&&operation.cancel&&<button type="button" className="fuel-cancel" onClick={operation.cancel}>Cancel download</button>}
  </section>
 </div>
}
