import {database} from '../../../db/raw';
import {sha256} from '../../../lib/session';
import {clientDecision,clientProfiles,clientView} from '../../../db/aprovacao';

/* Página do cliente (sem login) para um LOTE de conteúdos enviado pela equipe.
   Mostra só a peça, o texto da arte, a legenda e a mensagem da equipe.
   Briefing, histórico, comentários internos e versões antigas nunca saem daqui. */
const json=(d:any,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
async function byToken(t:string){
  if(!/^[0-9a-f]{48}$/.test(t))return null;
  return database().prepare('SELECT b.*,c.name AS client_name FROM approval_batches b JOIN clients c ON c.id=b.client_id WHERE b.token_hash=? AND b.expires_at>?')
    .bind(await sha256(t),Date.now()).first<any>();
}

export async function GET(req:Request){
  const b=await byToken(new URL(req.url).searchParams.get('l')||'');
  if(!b)return json({error:'Este link expirou ou não é válido. Peça um novo link para a equipe da Periférica.'},404);
  const rows=(await database().prepare(`SELECT t.id,t.title,t.category,t.format,t.channels,t.publish_date,t.art_text,t.caption,t.script,t.stage,t.client_status,
      (SELECT url FROM task_versions v WHERE v.task_id=t.id ORDER BY version DESC LIMIT 1) AS url,
      (SELECT kind FROM task_versions v WHERE v.task_id=t.id ORDER BY version DESC LIMIT 1) AS kind
    FROM approval_batch_items i JOIN tasks t ON t.id=i.task_id WHERE i.batch_id=? AND t.client_id=? ORDER BY i.position`).bind(b.id,b.client_id).all()).results as any[];
  return json({client:b.client_name,message:b.message,profiles:await clientProfiles(b.client_id),items:rows.map(t=>({id:t.id,title:t.title,category:t.category,format:t.format,channels:t.channels,
    publish_date:t.publish_date,art_text:t.art_text,caption:t.caption,script:String(t.category).startsWith('video')?t.script:'',
    media:t.url?{url:t.url,kind:t.kind}:null,status:clientView(t)}))});
}

export async function POST(req:Request){
  const p:any=await req.json().catch(()=>({}));
  const b=await byToken(String(p.l||''));
  if(!b)return json({error:'Este link expirou ou não é válido.'},404);
  const item=await database().prepare('SELECT i.task_id FROM approval_batch_items i JOIN tasks t ON t.id=i.task_id WHERE i.batch_id=? AND i.task_id=? AND t.client_id=?')
    .bind(b.id,String(p.task_id||''),b.client_id).first();
  if(!item)return json({error:'Conteúdo não encontrado neste link.'},404);
  const r=await clientDecision(String(p.task_id),String(p.decision||''),String(p.comment||''),'link de aprovação');
  return 'error' in r?json({error:r.error},r.status):json({ok:true});
}
