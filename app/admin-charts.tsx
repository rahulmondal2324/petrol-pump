'use client';
import {useState} from 'react';
export function TrendChart({series}:{series:{date:string;value:number}[]}){
 const [active,setActive]=useState<number|null>(null);
 const max=Math.max(1,...series.map(x=>Math.abs(x.value))),fmt=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
 const selected=active===null?null:series[active];
 return <div><div className="chart-caption">Recorded revenue · INR · {selected?selected.date+' — '+fmt(selected.value):'Select a day for its exact total'}</div><div className="trend-chart" aria-label="Recorded revenue by business date">{series.map((p,i)=><button key={p.date} className={'trend-column '+(active===i?'selected':'')} title={p.date+' '+fmt(p.value)} aria-label={p.date+' '+fmt(p.value)} onClick={()=>setActive(i)}><i style={{height:(Math.abs(p.value)/max*100)+'%',background:p.value<0?'#d43b46':undefined}}/></button>)}</div><div className="trend-labels"><span>{series[0]?.date}</span><span>{series.at(-1)?.date}</span></div>{!series.some(p=>p.value!==0)&&<p className="muted">No non-zero revenue recorded in this period.</p>}</div>
}

