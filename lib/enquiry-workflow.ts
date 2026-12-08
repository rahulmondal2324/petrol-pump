export const supportStatuses=['NEW','ASSIGNED','IN_PROGRESS','AWAITING_RESPONSE','RESOLVED','CLOSED','REOPENED'] as const;
export const franchiseStatuses=['NEW','UNDER_REVIEW','CONTACTED','DOCUMENTATION_REQUIRED','DISCUSSION','APPROVED','REJECTED','CLOSED','IN_PROGRESS','RESOLVED'] as const;
export const priorities=['LOW','NORMAL','HIGH','URGENT'] as const;
export const labelStatus=(v:string)=>v.toLowerCase().replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
export const isResolved=(v:string)=>['RESOLVED','CLOSED','APPROVED','REJECTED'].includes(v);

