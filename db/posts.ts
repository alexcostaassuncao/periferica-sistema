import {database} from './raw';
import {logTask} from './tarefas';
import {taskApproved} from './ciclos';

/* Posts da tarefa (os "formulários" do eKyte).
   A tarefa anda pelas etapas (briefing → copy → design → aprovação interna → cliente);
   cada post tem o seu briefing, a sua criação, a sua arte, a sua aprovação e a sua publicação. */

export const POST_FORMATS:Record<string,string>={feed:'Feed',carrossel_feed:'Carrossel feed',stories:'Story',carrossel_story:'Carrossel story',reels:'Reels',banner:'Banner',arte_grafica:'Arte gráfica',banner_site:'Banner de site'};
export const POST_CHANNELS:Record<string,string>={facebook:'Facebook',instagram:'Instagram',linkedin:'LinkedIn',google:'Google Meu Negócio',site:'Site'};
export const APPROVAL_LABEL:Record<string,string>={'':'Não enviado',aguardando:'Aguardando o cliente',aprovado:'Aprovado',ajustes:'Ajustes pedidos',reprovado:'Rejeitado',cancelado:'Cancelado'};
// Formatos que não levam legenda de post (story, banner, arte impressa...).
export const NO_CAPTION=['stories','carrossel_story','banner','arte_grafica','banner_site'];

type U={id:string;name:string}|null;

export const parseList=(v:any)=>{try{const a=JSON.parse(v||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string'):[];}catch{return [];}};
export const parseObj=(v:any)=>{try{const o=JSON.parse(v||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}catch{return {};}};

// Tarefas antigas (criadas pelo ciclo do mês ou importadas do eKyte) ganham o 1º post na primeira vez que são abertas.
export async function ensurePosts(taskId:string){
  const db=database();
  if(await db.prepare('SELECT 1 FROM task_posts WHERE task_id=? LIMIT 1').bind(taskId).first())return;
  const t:any=await db.prepare('SELECT * FROM tasks WHERE id=?').bind(taskId).first();
  if(!t)return;
  const id=crypto.randomUUID(),now=Date.now();
  const ch=t.channels==='instagram'?['instagram']:t.channels==='facebook'?['facebook']:['instagram','facebook'];
  const approval=t.stage==='aprovada'?'aprovado':t.stage==='cliente'?'aguardando':t.client_status==='ajustes'?'ajustes':t.client_status==='reprovada'?'reprovado':'';
  await db.batch([
    db.prepare(`INSERT INTO task_posts (id,task_id,position,title,format,channels,paid,caption,art_text,publish_at,approval,created_by,created_at,updated_at)
      VALUES (?,?,0,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,taskId,t.title,['feed','stories','reels'].includes(t.format)?t.format:'feed',JSON.stringify(ch),
      ['campanha','video_campanha'].includes(t.category)?1:0,t.caption||'',t.art_text||'',t.publish_date||'',approval,t.created_by||'',now,now),
    db.prepare('UPDATE task_versions SET post_id=? WHERE task_id=? AND post_id IS NULL').bind(id,taskId),
  ]);
}

// Telas antigas (grade do mês, Publicações, Gestão) ainda leem a legenda/arte da tarefa: espelha o 1º post nela.
export async function mirrorFirstPost(taskId:string){
  const db=database();
  const p:any=await db.prepare("SELECT * FROM task_posts WHERE task_id=? AND approval<>'cancelado' ORDER BY position,created_at LIMIT 1").bind(taskId).first();
  if(!p)return;
  await db.prepare('UPDATE tasks SET caption=?,art_text=?,format=?,publish_date=CASE WHEN ?<>\'\' THEN ? ELSE publish_date END WHERE id=?')
    .bind(p.caption,p.art_text,['feed','stories','reels'].includes(p.format)?p.format:p.format==='carrossel_story'?'stories':'feed',p.publish_at.slice(0,10),p.publish_at.slice(0,10),taskId).run();
}

/* Depois que um post muda de aprovação, a tarefa acompanha:
   - todos os posts ativos aprovados → tarefa Aprovada (entra na Publicação);
   - com o cliente e ninguém mais aguardando, mas algum post voltou (ajuste/rejeitado) → volta para a Aprovação interna. */
export async function syncTask(taskId:string,u:U){
  const db=database(),now=Date.now();
  const t:any=await db.prepare('SELECT id,stage FROM tasks WHERE id=?').bind(taskId).first();
  if(!t)return;
  const posts=(await db.prepare("SELECT title,approval,approval_note FROM task_posts WHERE task_id=? AND approval<>'cancelado'").bind(taskId).all()).results as any[];
  if(!posts.length)return;
  if(posts.every(p=>p.approval==='aprovado')){
    if(t.stage==='aprovada')return;
    const r=await db.prepare("UPDATE tasks SET stage='aprovada',client_status='aprovada',updated_at=? WHERE id=? AND stage<>'aprovada'").bind(now,taskId).run();
    if(r.meta.changes){await logTask(taskId,u,'aprovada',{from:t.stage,to:'aprovada',reason:posts.length>1?`Todos os ${posts.length} posts aprovados.`:'Post aprovado.'});await taskApproved(taskId);}
    return;
  }
  if(t.stage!=='cliente'||posts.some(p=>p.approval==='aguardando'))return;
  const back=posts.filter(p=>['ajustes','reprovado'].includes(p.approval));
  const st=back.some(p=>p.approval==='reprovado')?'reprovada':back.length?'ajustes':'';
  const fb=back.map(p=>`${p.title}: ${p.approval_note}`).join('\n').slice(0,2000);
  await db.prepare("UPDATE tasks SET stage='revisao',client_status=?,client_feedback=?,updated_at=? WHERE id=? AND stage='cliente'").bind(st,fb,now,taskId).run();
  await logTask(taskId,u,st==='reprovada'?'cliente_reprovou':st?'cliente_ajustes':'enviada',{from:'cliente',to:'revisao',reason:fb||'Posts respondidos; há posts que ainda não foram para o cliente.'});
}

/* Resposta a UM post.
   origem 'cliente': só responde post aguardando o cliente (link, grade).
   origem 'equipe': a equipe marca como aprovado / rejeitado / ajustes / cancelado / não enviado (ex.: o cliente respondeu no WhatsApp). */
export async function postDecision(postId:string,decision:string,comment:string,origem:string,u:U,team=false):Promise<{ok:true}|{error:string;status:number}>{
  const db=database(),now=Date.now();
  comment=String(comment||'').trim().slice(0,2000);
  const p:any=await db.prepare('SELECT id,task_id,title,approval FROM task_posts WHERE id=?').bind(postId).first();
  if(!p)return {error:'Post não encontrado.',status:404};
  const map:Record<string,string>={aprovar:'aprovado',ajustes:'ajustes',reprovar:'reprovado',cancelar:'cancelado',reabrir:''};
  const to=map[decision];
  if(to===undefined||(!team&&!['aprovado','ajustes','reprovado'].includes(to)))return {error:'Escolha aprovar, pedir ajuste ou reprovar.',status:400};
  if(to==='reprovado'&&comment.length<5)return {error:'Conte o motivo e o que precisa mudar.',status:400};
  if(to==='ajustes'&&comment.length<3)return {error:'Conte o que você gostaria de ajustar.',status:400};
  const cond=team?'approval<>?':"approval='aguardando' AND ?<>''";
  const r=await db.prepare(`UPDATE task_posts SET approval=?,approval_note=?,approval_at=?,updated_at=? WHERE id=? AND ${cond}`).bind(to,comment,now,now,postId,to).run();
  if(!r.meta.changes)return {error:team?'O post já está nessa situação.':'Este conteúdo já foi respondido. Obrigado!',status:409};
  const action={aprovado:'post_aprovado',ajustes:'cliente_ajustes',reprovado:'cliente_reprovou',cancelado:'post_cancelado','':'post_reaberto'}[to]!;
  await logTask(p.task_id,u,action,{reason:`${p.title}${comment?' — '+comment:''}${team?'':` (${origem})`}`,post:postId});
  await syncTask(p.task_id,u);
  if(to==='cancelado')await mirrorFirstPost(p.task_id);
  return {ok:true};
}

// Situação do post para o cliente (mesmas palavras da tela de aprovação).
export const postClientView=(approval:string)=>approval==='aprovado'?'aprovada':approval==='aguardando'?'aguardando':approval==='reprovado'?'reprovada':approval==='ajustes'?'ajustes':'producao';
