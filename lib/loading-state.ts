export type LoadingOperation={id:string;message:string;progress?:number;cancel?:()=>void;route?:boolean};
export function registerOperation(operations:readonly LoadingOperation[],operation:LoadingOperation):LoadingOperation[]{
 const previous=operations.find(o=>o.id===operation.id);
 if(!previous)return [...operations,operation];
 if(previous.message===operation.message&&previous.progress===operation.progress&&previous.cancel===operation.cancel&&previous.route===operation.route)return operations as LoadingOperation[];
 return operations.map(o=>o.id===operation.id?operation:o);
}
export function finishOperation(operations:readonly LoadingOperation[],id:string):LoadingOperation[]{
 return operations.some(o=>o.id===id)?operations.filter(o=>o.id!==id):operations as LoadingOperation[];
}
export function operationProgress(received:number,total:number){return Number.isFinite(total)&&total>0&&received>=0&&received<=total?Math.floor(received/total*100):undefined}

export function isWorkspacePath(path:string|null){return !!path&&(/^(?:\/admin|\/staff|\/record)(?:\/|$)/.test(path)||['/login','/forgot-password','/reset-password'].includes(path.replace(/\/$/,'')))}
