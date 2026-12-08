'use client';
import Link,{useLinkStatus} from 'next/link';
import type {ComponentProps} from 'react';
import {useOperation} from './admin-loading-provider';
function PendingLink({message,major}:{message:string;major:boolean}){const {pending}=useLinkStatus();useOperation(pending&&major,undefined,message);return !major&&pending?<span className="inline-link-pending" aria-label="Loading"/>:null}
export function AdminLink({children,href,...props}:ComponentProps<typeof Link>){
 const path=typeof href==='string'?href:href.pathname??'';
 const major=path==='/staff'||path.startsWith('/record/');
 const message=path.startsWith('/record/')?'Loading record information...':'Loading staff workspace...';
 return <Link href={href} {...props}>{children}<PendingLink major={major} message={message}/></Link>
}
