import test from 'node:test';
import assert from 'node:assert/strict';
import {xlsx,reportDownload} from '../lib/xlsx.ts';
import {corporatePdf} from '../lib/report-pdf.ts';
import {supportStatuses,franchiseStatuses,isResolved} from '../lib/enquiry-workflow.ts';
test('report exports are real XLSX, CSV and PDF with safe text',async()=>{
 const rows=[['Reference','Total'],['=1+1','12.50'],['Example & (test)','0']];
 const book=xlsx(rows);assert.equal(book.readUInt32LE(0),0x04034b50);assert.ok(book.includes(Buffer.from('xl/worksheets/sheet1.xml')));assert.ok(book.includes(Buffer.from('Example &amp; (test)')));assert.ok(book.includes(Buffer.from('t="inlineStr"')));
 const csv=await reportDownload(rows,'test','csv').text();assert.ok(csv.includes('"\'=1+1"'));
 const pdf=corporatePdf(rows,'Example report','2026-12-07');assert.ok(pdf.toString().startsWith('%PDF-1.4'));assert.ok(pdf.includes(Buffer.from('Example report')));assert.ok(pdf.includes(Buffer.from('startxref')));
});
test('corporate report supports multiple pages and page numbers',()=>{
 const pdf=corporatePdf([['Reference','Details'],...Array.from({length:160},(_,i)=>[String(i),'A long example'])],'Report','Today').toString();assert.match(pdf,/Page 2/);assert.match(pdf,/\/Type \/Pages \/Count [2-9]/);
});
test('customer statuses and franchise stages remain distinct',()=>{
 assert.ok(supportStatuses.includes('REOPENED'));assert.ok(franchiseStatuses.includes('DOCUMENTATION_REQUIRED'));assert.ok(isResolved('APPROVED'));assert.equal(isResolved('AWAITING_RESPONSE'),false);
});

