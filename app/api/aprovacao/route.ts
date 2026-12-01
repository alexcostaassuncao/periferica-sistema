import {database} from '../../../db/raw';
import {sha256} from '../../../lib/session';
import {clientProfiles} from '../../../db/aprovacao';
import {parseList,postClientView,postDecision} from '../../../db/posts';

/* Página do cliente (sem login) para um LOTE de posts enviado pela equipe.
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
  const rows=(await database().prepare(`SELECT p.id,p.title,p.format,p.channels,p.paid,p.hide_sponsored,p.publish_at,p.art_text,p.caption,p.approval,t.category,t.script,
      (SELECT url FROM task_versions v WHERE v.post_id=p.id ORDER BY version DESC LIMIT 1) AS url,
      (SELECT kind FROM task_versions v WHERE v.post_id=p.id ORDER BY version DESC LIMIT 1) AS kind
    FROM approval_batch_posts i JOIN task_posts p ON p.id=i.post_id JOIN tasks t ON t.id=p.task_id
    WHERE i.batch_id=? AND t.client_id=? AND p.approval<>'cancelado' ORDER BY i.position`).bind(b.id,b.client_id).all()).results as any[];
  return json({client:b.client_name,message:b.message,profiles:await clientProfiles(b.client_id),items:rows.map(p=>{
    const ch=parseList(p.channels);
    return {id:p.id,title:p.title,category:p.category,format:p.format,paid:!!p.paid&&!p.hide_sponsored,
      channels:ch.includes('instagram')&&ch.includes('facebook')?'ambos':ch.includes('facebook')?'facebook':'instagram',
      publish_date:String(p.publish_at||'').slice(0,10),art_text:p.art_text,caption:p.caption,script:String(p.category).startsWith('video')?p.script:'',
      media:p.url?{url:p.url,kind:p.kind}:null,status:postClientView(p.approval)};
  })});
}

export async function POST(req:Request){
  const p:any=await req.json().catch(()=>({}));
  const b=await byToken(String(p.l||''));
  if(!b)return json({error:'Este link expirou ou não é válido.'},404);
  const postId=String(p.post_id||p.task_id||'');
  const item=await database().prepare('SELECT i.post_id FROM approval_batch_posts i JOIN task_posts x ON x.id=i.post_id JOIN tasks t ON t.id=x.task_id WHERE i.batch_id=? AND i.post_id=? AND t.client_id=?')
    .bind(b.id,postId,b.client_id).first();
  if(!item)return json({error:'Conteúdo não encontrado neste link.'},404);
  const r=await postDecision(postId,String(p.decision||''),String(p.comment||''),'link de aprovação',null);
  return 'error' in r?json({error:r.error},r.status):json({ok:true});
}
