// Minimal standards-compliant XLSX exporter. Inline strings preserve references and prevent spreadsheet formula execution.
import {Buffer} from 'node:buffer';
import {corporatePdf} from './report-pdf.ts';
import {csv} from './calc.ts';
const esc=(v:string)=>v.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function crc(data:Buffer){let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function zip(files:Record<string,string>){const local:Buffer[]=[],central:Buffer[]=[];let offset=0;for(const [path,value] of Object.entries(files)){const name=Buffer.from(path),data=Buffer.from(value),crc32=crc(data),h=Buffer.alloc(30),c=Buffer.alloc(46);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(crc32,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(name.length,26);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc32,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);local.push(h,name,data);central.push(c,name);offset+=h.length+name.length+data.length}const dir=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...local,dir,end])}
export function xlsx(rows:readonly (readonly string[])[]){
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/package/2006/relationships';
 const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 return zip({
 '[Content_Types].xml':xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':xml+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':xml+'<workbook xmlns="'+ns+'" xmlns:r="'+office+'"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':xml+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':xml+'<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(String(v))+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>'
 })
}
export function reportDownload(rows:string[][],name:string,format:string|null,title=name,period=''){
 const ext=format==='pdf'?'pdf':format==='xlsx'?'xlsx':'csv';
 const body=ext==='pdf'?new Uint8Array(corporatePdf(rows,title,period+' | Generated '+new Date().toISOString().slice(0,10)+' | '+Math.max(0,rows.length-1)+' records')):ext==='xlsx'?new Uint8Array(xlsx(rows)):new TextEncoder().encode('\uFEFF'+csv(rows));
 const type=ext==='pdf'?'application/pdf':ext==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv; charset=utf-8';
 return new Response(body,{headers:{'Content-Type':type,'Content-Length':String(body.byteLength),'Content-Disposition':'attachment; filename="'+name+'.'+ext+'"','Cache-Control':'private, no-store, no-transform'}});
}
