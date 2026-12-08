import test from 'node:test';
import assert from 'node:assert/strict';
import { csvContracts, importDocuments } from '../lib/imports.ts';

test('terminal ID, immutable source and malformed row controls',()=>{
  const header=csvContracts.pos.join(',');
  const row='POS-1,abc,shift,nozzle,2026-11-07T09:00:00+05:30,2,CARD,204,RRN1';
  const result=importDocuments('pos',[header,row,row,row.replace('POS-1','UNKNOWN')].join('\n'),'POS-1');
  assert.equal(result.documents.length,1);
  assert.equal(result.documents[0].kind,'sale');
  assert.equal(result.documents[0].key,importDocuments('pos',header+'\n'+row,'POS-1').documents[0].key);
  assert.deepEqual(result.errors.map(e=>e.row),[3,4]);
});
test('settlement batches group matches and report conflicting headers',()=>{
  const header=csvContracts.bank.join(',');
  const prefix='BANK1,001,CARD,UTR,2026-11-07T09:00:00+05:30,10000,180,';
  const result=importDocuments('bank',[header,prefix+'receipt-a,6000',prefix+'receipt-b,4000'].join('\n'),'BANK1');
  assert.deepEqual(result.documents[0].rows,[2,3]);
  assert.equal(result.documents[0].kind,'settlement');
  const conflict=importDocuments('bank',[header,prefix+'receipt-a,6000',prefix.replace(',180,',',200,')+'receipt-b,4000'].join('\n'),'BANK1');
  assert.equal(conflict.documents.length,0);
  assert.equal(conflict.errors.length,1);
});
