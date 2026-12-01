import {database} from './raw';
import {POST_FORMATS} from './posts';
import {MES} from './ciclos';

/* Modelos de tarefa (Cadastros → Modelos de tarefa).
   Cada item diz quantos posts de um formato entram por semana ou por mês.
   Ao criar a tarefa do mês, os posts nascem com nome, formato e data de veiculação espalhada nas semanas. */
export type Item={label:string;format:string;qty:number;freq:'semana'|'mes'};

export function cleanItems(v:any):Item[]{
  return (Array.isArray(v)?v:[]).slice(0,12).map((x:any)=>({
    label:String(x?.label||'').trim().slice(0,40)||'Post',
    format:POST_FORMATS[x?.format]?x.format:'feed',
    qty:Math.max(0,Math.min(31,Math.floor(Number(x?.qty)||0))),
    freq:(x?.freq==='mes'?'mes':'semana') as Item['freq'],
  })).filter(x=>x.qty>0);
}
export const parseItems=(v:any)=>{try{return cleanItems(JSON.parse(v||'[]'));}catch{return [];}};

export async function listTemplates(all=false){
  const rows=(await database().prepare(`SELECT * FROM task_templates ${all?'':'WHERE active=1'} ORDER BY name`).all()).results as any[];
  return rows.map(r=>({...r,items:parseItems(r.items)}));
}

// Segundas-feiras do mês (as semanas de produção). Se o mês tiver um número de semanas ajustado, usa só as primeiras.
function mondays(month:string){
  const [y,m]=month.split('-').map(Number),out:Date[]=[];
  for(let d=1;d<=new Date(y,m,0).getDate();d++){const x=new Date(y,m-1,d);if(x.getDay()===1)out.push(x);}
  return out;
}
const iso=(d:Date)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

/* Posts que o modelo gera no mês.
   Semanal: N por semana, espalhados de terça a sexta (2 por semana → terça e sexta; 1 → quinta).
   Mensal: espalhados ao longo das semanas. Data de veiculação às 10h. */
export function expand(items:Item[],month:string,weeks:number){
  const [y,m]=month.split('-').map(Number),first=new Date(y,m-1,1),last=new Date(y,m,0);
  let ws=mondays(month);
  // Semana a mais (ajustada à mão): primeiro a semana parcial do começo do mês (ex.: 1º a 4/12), depois a do fim.
  if(ws.length<weeks&&first.getDay()!==1){const n=new Date(ws[0]);n.setDate(n.getDate()-7);ws.unshift(n);}
  while(ws.length<weeks){const n=new Date(ws[ws.length-1]);n.setDate(n.getDate()+7);ws.push(n);}
  ws=ws.slice(0,Math.max(1,weeks));
  const day=(week:number,offset:number)=>{const d=new Date(ws[Math.min(week,ws.length-1)]);d.setDate(d.getDate()+offset);return d>last?last:d<first?first:d;};
  const posts:{title:string;format:string;publish_at:string;week:number}[]=[];
  for(const it of items){
    const total=it.freq==='semana'?it.qty*ws.length:it.qty;
    for(let i=0;i<total;i++){
      let week:number,offset:number;
      if(it.freq==='semana'){week=Math.floor(i/it.qty);const j=i%it.qty;offset=Math.min(4,Math.max(1,Math.round((j+0.5)*5/it.qty)));}
      else{week=Math.floor(i*ws.length/Math.max(total,1));offset=3;}
      posts.push({title:`${it.label} ${i+1}`,format:it.format,publish_at:iso(day(week,offset))+'T10:00',week:week+1});
    }
  }
  return posts.sort((a,b)=>a.publish_at.localeCompare(b.publish_at));
}
export const monthTitle=(pattern:string,month:string)=>(pattern||'{MES}').replace(/\{MES\}/g,MES[+month.slice(5)-1].toUpperCase()).replace(/\{mes\}/g,MES[+month.slice(5)-1]).replace(/\{ANO\}/gi,month.slice(0,4));
