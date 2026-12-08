import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { database } from '../lib/db.ts';

const tables=['Outlet','User','Product','Tank','Chart','Dispenser','Nozzle','Price','Period','Shift',
  'Event','JournalLine','Movement','SaleLine','Tender','Feedback','Job','Attachment','WebsiteEntry','WebsiteEnquiry','WebsiteMedia','WebsiteMail'] as const;
const journalSql='SELECT coalesce(sum(debit),0)::text debit, coalesce(sum(credit),0)::text credit FROM "JournalLine"';
const checksum=(text:string)=>createHash('sha256').update(text).digest('hex');
const [operation,path]=process.argv.slice(2);
if(!path||!['create','restore'].includes(operation))throw new Error('Usage: pnpm backup create|restore PATH');
const db=database();
try{
  if(operation==='create'){
    const snapshot=await db.$transaction(async tx=>{
      const rows:Record<string,string[]>={};
      for(const table of tables){
        const result=await tx.$queryRawUnsafe<{row:string}[]>('SELECT row_to_json(t)::text AS row FROM "'+table+'" t'+
          (table==='Event'?' ORDER BY t.created, t.id':table==='Price'?' ORDER BY t.effective':''));
        rows[table]=result.map(r=>r.row);
      }
      return JSON.stringify({version:1,trial:await tx.$queryRawUnsafe(journalSql),rows});
    },{isolationLevel:'RepeatableRead',timeout:120000});
    await writeFile(path,JSON.stringify({sha256:checksum(snapshot),snapshot}),{flag:'wx',mode:0o600});
    console.log('Backup created and checksummed.');
  }else{
    const envelope=JSON.parse(await readFile(path,'utf8'));
    if(typeof envelope.snapshot!=='string'||checksum(envelope.snapshot)!==envelope.sha256)throw new Error('Backup integrity check failed');
    const payload=JSON.parse(envelope.snapshot);
    if(payload.version!==1||!tables.filter(t=>!t.startsWith('Website')).every(t=>Array.isArray(payload.rows[t])))throw new Error('Unsupported backup format');
    const trial=await db.$transaction(async tx=>{
      const occupied=await tx.outlet.count();
      if(occupied)throw new Error('Restore only into an empty, separately migrated database');
      for(const table of tables){
        const entries=(payload.rows[table]??[]) as string[];
        for(let i=0;i<entries.length;i+=500){
          const chunk='['+entries.slice(i,i+500).join(',')+']';
          await tx.$executeRawUnsafe('INSERT INTO "'+table+'" SELECT * FROM json_populate_recordset(NULL::"'+table+'", $1::json)',chunk);
        }
      }
      const found=await tx.$queryRawUnsafe(journalSql);
      if(JSON.stringify(found)!==JSON.stringify(payload.trial))throw new Error('Trial balance differs from the backup');
      return found;
    },{timeout:120000});
    console.log('Restored database. Trial balance:',trial);
  }
}finally{await db.$disconnect();}
