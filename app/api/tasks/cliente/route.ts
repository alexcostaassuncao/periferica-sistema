import {database} from '../../../../db/raw';
import {sha256} from '../../../../lib/session';
import {clientDecision,clientProfiles} from '../../../../db/aprovacao';

// Página de aprovação do cliente (sem login). Mostra SÓ a entrega atual, a legenda e a mensagem da equipe.
// Briefing, histórico, comentários internos e versões antigas nunca saem daqui.
const json=(d:any,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
async function byToken(t:string){
  if(!/^[0-9a-f]{48}$/.test(t))return null;
  return database().prepare("SELECT t.*,c.name AS client_name FROM tasks t JOIN clients c ON c.id=t.client_id WHERE t.share_hash=? AND t.share_expires>?").bind(await sha256(t),Date.now()).first<any>();
}

export async function GET(req:Request){
  const t=await byToken(new URL(req.url).searchParams.get('t')||'');
  if(!t)return json({error:'Este link expirou ou não é válido. Peça um novo link para a equipe da Periférica.'},404);
  const v:any=await database().prepare('SELECT url,kind FROM task_versions WHERE task_id=? ORDER BY version DESC LIMIT 1').bind(t.id).first();
  return json({client:t.client_name,profiles:await clientProfiles(t.client_id),category:t.category,art_text:t.art_text,publish_date:t.publish_date,title:t.title,format:t.format,channels:t.channels,caption:t.caption,message:t.client_message,
    media:v?{url:v.url,kind:v.kind}:null,status:t.client_status});
}

export async function POST(req:Request){
  const p:any=await req.json().catch(()=>({}));
  const t=await byToken(String(p.t||''));
  if(!t)return json({error:'Este link expirou ou não é válido.'},404);
  if(t.stage!=='cliente'||t.client_status!=='aguardando')return json({error:'Este material já foi respondido. Obrigado!'},409);
  const r=await clientDecision(t.id,String(p.decision||''),String(p.comment||''),'link');
  return 'error' in r?json({error:r.error},r.status):json({ok:true});
}
