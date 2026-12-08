// Self-contained, paginated corporate report PDF; standard fonts and safe literal strings.
import {Buffer} from 'node:buffer';
const plain=(v:string)=>v.normalize('NFKD').replace(/\u20B9/g,'INR ').replace(/[\u2013\u2014]/g,'-').replace(/[^\x20-\x7E]/g,'?');
const literal=(v:string)=>plain(v).replace(/[\\()]/g,'\\$&');
const wrap=(v:string,n:number)=>{const source=plain(v),lines:string[]=[];for(let i=0;i<source.length;i+=n)lines.push(source.slice(i,i+n));return lines.length?lines:['']};
export function corporatePdf(rows:string[][],title:string,meta:string){
 const headings=rows[0]??[],data=rows.slice(1),width=842,height=595,margin=35,tableWidth=772,cols=Math.max(1,headings.length),cw=tableWidth/cols,chars=Math.max(8,Math.floor((cw-10)/4.6));
 const pages:string[][]=[],headerLines=headings.map(h=>wrap(h,chars)),headerHeight=Math.max(28,Math.max(1,...headerLines.map(x=>x.length))*10+12);
 let page:string[]=[],y=0,index=0;
 const text=(x:number,y:number,s:string,size=9,font='F1',color='0.08 0.13 0.19')=>page.push('BT /'+font+' '+size+' Tf '+color+' rg '+x.toFixed(2)+' '+y.toFixed(2)+' Td ('+literal(s)+') Tj ET');
 const rect=(x:number,y:number,w:number,h:number,color:string)=>page.push(color+' rg '+[x,y,w,h].map(n=>n.toFixed(2)).join(' ')+' re f');
 function start(){page=[];pages.push(page);index++;rect(0,height-87,width,87,'0.063 0.11 0.17');rect(36,height-29,29,5,'1 0.392 0.122');rect(36,height-36,22,5,'1 0.392 0.122');rect(36,height-43,16,5,'1 0.392 0.122');text(76,height-33,'RIVERBEND FUEL & ENERGY',15,'F2','1 1 1');text(76,height-53,title,13,'F2','1 1 1');text(76,height-69,meta,8,'F1','0.82 0.86 0.9');text(margin,26,'Confidential - authorised business use only',8,'F1','0.35 0.4 0.47');text(width-100,26,'Page '+index,8,'F1','0.35 0.4 0.47');y=height-110;rect(margin,y-headerHeight,tableWidth,headerHeight,'0.91 0.93 0.95');headerLines.forEach((lines,i)=>lines.forEach((l,j)=>text(margin+i*cw+5,y-12-j*10,l,8,'F2')));y-=headerHeight}
 start();
 if(!data.length)text(margin,y-25,'No records match the selected filters.');
 for(const [i,row] of data.entries()){
  const lines=headings.map((_,j)=>wrap(row[j]??'',chars)),n=Math.max(...lines.map(l=>l.length));
  for(let begin=0;begin<n;){if(y<70)start();const count=Math.min(n-begin,Math.max(1,Math.floor((y-45-10)/10))),h=count*10+10;if(y-h<45){start();continue}if(i%2===0)rect(margin,y-h,tableWidth,h,'0.97 0.98 0.99');lines.forEach((ls,j)=>ls.slice(begin,begin+count).forEach((l,k)=>text(margin+j*cw+5,y-12-k*10,l,8)));y-=h;begin+=count}
 }
 const objects:string[]=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
 const refs:number[]=[];
 for(const p of pages){const stream=p.join('\n'),id=objects.length+1;refs.push(id);objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(id+1)+' 0 R >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream')}
 objects[1]='<< /Type /Pages /Count '+refs.length+' /Kids ['+refs.map(i=>i+' 0 R').join(' ')+'] >>';
 let body='%PDF-1.4\n',offsets=[0];for(const [i,o] of objects.entries()){offsets.push(Buffer.byteLength(body));body+=(i+1)+' 0 obj\n'+o+'\nendobj\n'}const xref=Buffer.byteLength(body);body+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
 return Buffer.from(body);
}

