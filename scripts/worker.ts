import { setTimeout as delay } from 'node:timers/promises';
import { work } from '../lib/jobs.ts';
import { database } from '../lib/db.ts';
import { workWebsiteMail } from '../lib/website-mail.ts';

let stopped=false;
process.on('SIGINT',()=>{stopped=true;});
process.on('SIGTERM',()=>{stopped=true;});
try{
  do{
    try{const job=await work(),mail=await workWebsiteMail();if(!job&&!mail&&!process.argv.includes('--once'))await delay(5000);}
    catch{console.error('Job transaction failed. A queued job can be retried.');if(process.argv.includes('--once'))process.exitCode=1;else await delay(10000);}
  }while(!stopped&&!process.argv.includes('--once'));
}finally{await database().$disconnect();}
