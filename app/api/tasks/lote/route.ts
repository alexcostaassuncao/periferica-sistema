import {database} from '../../../../db/raw';
import {currentUser,sameOrigin} from '../../../../lib/auth';
import {mailReady,sendMail} from '../../../../lib/mail';
import {sha256} from '../../../../lib/session';
import {siteOrigin} from '../../../../db/social';
import {canSeeTasks,logTask,taskCan,visibilitySql,type U} from '../../../../db/tarefas';
import {ensurePosts} from '../../../../db/posts';

/* Envia um LOTE de POSTS para aprovação do cliente: a equipe escolhe alguns posts (ex.: 3 ou 4, de uma ou mais tarefas)
   e o cliente recebe UM link com todos eles. Cada post é respondido separadamente.
   Aceita post_ids (posts escolhidos) ou task_ids (todos os posts com arte dessas tarefas que ainda não foram aprovados). */
const json=(d:any,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
const s=(v:any,max:number)=>String(v??'').trim().slice(0,max);
const ids=(v:any)=>[...new Set((Array.isArray(v)?v:[]).filter((x:any)=>typeof x==='string'))].slice(0,60) as string[];

export async function POST(req:Request){
  const u=currentUser(req) as U|null;
  if(!canSeeTasks(u)||!sameOrigin(req))return json({error:'Você não tem acesso às tarefas.'},403);
  const p:any=await req.json().catch(()=>({}));
  const db=database(),vis=visibilitySql(u!);
  const postIds=ids(p.post_ids),taskIds=ids(p.task_ids);
  if(!postIds.length&&!taskIds.length)return json({error:'Escolha ao menos um post.'},400);
  for(const t of taskIds)await ensurePosts(t);
  const sel=`SELECT p.id,p.title,p.task_id,p.approval,p.position,t.stage,t.category,t.client_id,t.title AS task_title,t.responsible_id,t.assignee_id,t.created_by,
      c.name AS client_name,c.phone AS client_phone,c.contact_name AS client_contact,
      (SELECT COUNT(*) FROM task_versions v WHERE v.post_id=p.id) AS versions
    FROM task_posts p JOIN tasks t ON t.id=p.task_id JOIN clients c ON c.id=t.client_id WHERE ${vis.sql} AND `;
  let rows:any[];
  if(postIds.length){
    rows=(await db.prepare(sel+`p.id IN (${postIds.map(()=>'?').join(',')})`).bind(...vis.args,...postIds).all()).results as any[];
    if(rows.length!==postIds.length)return json({error:'Algum post não foi encontrado (ou está fora da sua carteira). Atualize a página.'},404);
    const order=new Map(postIds.map((id,i)=>[id,i]));rows.sort((a,b)=>order.get(a.id)!-order.get(b.id)!);
  }else{
    rows=(await db.prepare(sel+`p.task_id IN (${taskIds.map(()=>'?').join(',')}) AND p.approval NOT IN ('aprovado','cancelado') AND EXISTS (SELECT 1 FROM task_versions v WHERE v.post_id=p.id)`)
      .bind(...vis.args,...taskIds).all()).results as any[];
    const order=new Map(taskIds.map((id,i)=>[id,i]));rows.sort((a,b)=>order.get(a.task_id)!-order.get(b.task_id)!||a.position-b.position);
    const semPost=taskIds.filter(t=>!rows.some(r=>r.task_id===t));
    if(semPost.length)return json({error:'Há tarefa sem post com arte para enviar (ou todos os posts já foram aprovados). Abra a tarefa e confira.'},400);
  }
  if(new Set(rows.map(r=>r.client_id)).size>1)return json({error:'Um link é para um cliente só. Escolha posts do mesmo cliente.'},400);
  for(const r of rows){
    if(!taskCan(u!,r).share)return json({error:`"${r.task_title}" não está na aprovação interna (ou você não pode liberar para o cliente).`},400);
    if(!r.versions)return json({error:`O post "${r.title}" ainda não tem arte ou vídeo anexado.`},400);
    if(['aprovado','cancelado'].includes(r.approval))return json({error:`O post "${r.title}" já está ${r.approval}.`},400);
  }
  const client=rows[0],now=Date.now(),message=s(p.message,2000);
  const token=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
  const url=`${siteOrigin}/aprovacao.html?l=${token}`;
  if(p.via==='email'){
    const to=s(p.to,200).toLowerCase();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to))return json({error:'Informe o email do cliente.'},400);
    if(!mailReady())return json({error:'O envio de emails ainda não está configurado na Vercel.'},503);
    const ok=await sendMail({to,subject:'Conteúdos para aprovação | Periférica',text:`${message||'Olá! Seguem os conteúdos para sua aprovação.'}\n\nVeja e aprove por aqui: ${url}\n\nPeriférica`});
    if(!ok)return json({error:'O email não saiu. Confira o servidor de email.'},502);
  }
  const batch=crypto.randomUUID(),tasks=[...new Map(rows.map(r=>[r.task_id,r])).values()];
  await db.batch([
    db.prepare('INSERT INTO approval_batches (id,client_id,token_hash,message,created_by,created_by_name,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?)')
      .bind(batch,client.client_id,await sha256(token),message,u!.id,u!.name,now,now+30*86400000),
    ...rows.map((r,i)=>db.prepare('INSERT INTO approval_batch_posts (batch_id,post_id,position) VALUES (?,?,?)').bind(batch,r.id,i)),
    ...rows.map(r=>db.prepare("UPDATE task_posts SET approval='aguardando',approval_note='',approval_at=NULL,updated_at=? WHERE id=?").bind(now,r.id)),
    ...tasks.map(t=>db.prepare("UPDATE tasks SET stage='cliente',client_status='aguardando',client_feedback='',client_message=?,updated_at=? WHERE id=?").bind(message,now,t.task_id)),
  ]);
  const via=p.via==='email'?'Enviada por email':p.via==='whatsapp'?'Enviada por WhatsApp':'Link gerado';
  for(const t of tasks){
    const mine=rows.filter(r=>r.task_id===t.task_id);
    await logTask(t.task_id,u,'liberada',{from:t.stage,to:'cliente',toUser:t.client_contact||t.client_name,reason:`${via} · ${mine.length} post(s): ${mine.map(r=>r.title).join(', ')}`.slice(0,2000)});
  }
  return json({url,phone:client.client_phone||'',count:rows.length});
}
