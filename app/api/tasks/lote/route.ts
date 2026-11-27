import {database} from '../../../../db/raw';
import {currentUser,sameOrigin} from '../../../../lib/auth';
import {mailReady,sendMail} from '../../../../lib/mail';
import {sha256} from '../../../../lib/session';
import {siteOrigin} from '../../../../db/social';
import {canSeeTasks,logTask,taskCan,visibilitySql,type U} from '../../../../db/tarefas';

/* Envia um LOTE de conteúdos para aprovação do cliente: a equipe escolhe alguns (ex.: 3 ou 4 posts)
   e o cliente recebe UM link com todos eles. Cada conteúdo é respondido separadamente. */
const json=(d:any,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
const s=(v:any,max:number)=>String(v??'').trim().slice(0,max);

export async function POST(req:Request){
  const u=currentUser(req) as U|null;
  if(!canSeeTasks(u)||!sameOrigin(req))return json({error:'Você não tem acesso às tarefas.'},403);
  const p:any=await req.json().catch(()=>({}));
  const ids=[...new Set((Array.isArray(p.task_ids)?p.task_ids:[]).filter((x:any)=>typeof x==='string'))].slice(0,30) as string[];
  if(!ids.length)return json({error:'Escolha ao menos um conteúdo.'},400);
  const db=database(),vis=visibilitySql(u!);
  const rows=(await db.prepare(`SELECT t.*,c.name AS client_name,c.phone AS client_phone,c.contact_name AS client_contact,
      (SELECT COUNT(*) FROM task_versions v WHERE v.task_id=t.id) AS versions
    FROM tasks t JOIN clients c ON c.id=t.client_id WHERE t.id IN (${ids.map(()=>'?').join(',')}) AND ${vis.sql}`).bind(...ids,...vis.args).all()).results as any[];
  if(rows.length!==ids.length)return json({error:'Algum conteúdo não foi encontrado (ou está fora da sua carteira). Atualize a página.'},404);
  if(new Set(rows.map(r=>r.client_id)).size>1)return json({error:'Um link é para um cliente só. Escolha conteúdos do mesmo cliente.'},400);
  for(const t of rows){
    if(!taskCan(u!,t).share)return json({error:`"${t.title}" não está na aprovação interna (ou você não pode liberar para o cliente).`},400);
    if(!t.versions)return json({error:`"${t.title}" ainda não tem arte ou vídeo anexado.`},400);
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
  const batch=crypto.randomUUID();
  const order=new Map(ids.map((id,i)=>[id,i]));
  await db.batch([
    db.prepare('INSERT INTO approval_batches (id,client_id,token_hash,message,created_by,created_by_name,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?)')
      .bind(batch,client.client_id,await sha256(token),message,u!.id,u!.name,now,now+30*86400000),
    ...rows.map(t=>db.prepare('INSERT INTO approval_batch_items (batch_id,task_id,position) VALUES (?,?,?)').bind(batch,t.id,order.get(t.id)||0)),
    ...rows.map(t=>db.prepare("UPDATE tasks SET stage='cliente',client_status='aguardando',client_feedback='',client_message=?,updated_at=? WHERE id=?").bind(message,now,t.id)),
  ]);
  const via=p.via==='email'?'Enviada por email':p.via==='whatsapp'?'Enviada por WhatsApp':'Link gerado';
  for(const t of rows)await logTask(t.id,u,'liberada',{from:t.stage,to:'cliente',toUser:t.client_contact||t.client_name,reason:`${via} · lote com ${rows.length} conteúdo(s)`});
  return json({url,phone:client.client_phone||'',count:rows.length});
}
