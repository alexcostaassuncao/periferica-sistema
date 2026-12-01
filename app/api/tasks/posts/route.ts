import {database} from '../../../../db/raw';
import {currentUser,sameOrigin} from '../../../../lib/auth';
import {canSeeTasks,cleanUrl,isTaskManager,logTask,taskCan,visibilitySql,type U} from '../../../../db/tarefas';
import {clientProfiles} from '../../../../db/aprovacao';
import {POST_CHANNELS,POST_FORMATS,mirrorFirstPost,parseList,parseObj,postDecision} from '../../../../db/posts';

/* Post da tarefa (o "formulário" do eKyte): Briefing, Criação, Histórico, comentários, aprovação e publicação. */
const json=(d:any,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
const denied=(m='Você não tem acesso a este post.')=>json({error:m},403);
const s=(v:any,max:number)=>String(v??'').trim().slice(0,max);
const has=(u:U,a:string)=>u.admin||u.areas.includes(a);
const MANUAL_NETS=['facebook','instagram','linkedin','google','site','meta_ads'];

async function loadPost(u:U,id:string){
  const vis=visibilitySql(u);
  return database().prepare(`SELECT p.*,t.stage,t.category,t.client_id,t.title AS task_title,t.responsible_id,t.assignee_id,t.created_by AS task_created_by,c.name AS client_name,c.squad
    FROM task_posts p JOIN tasks t ON t.id=p.task_id JOIN clients c ON c.id=t.client_id WHERE p.id=? AND ${vis.sql}`).bind(id,...vis.args).first<any>();
}
async function loadTask(u:U,id:string){
  const vis=visibilitySql(u);
  return database().prepare('SELECT t.*,c.name AS client_name FROM tasks t JOIN clients c ON c.id=t.client_id WHERE t.id=? AND '+vis.sql).bind(id,...vis.args).first<any>();
}
// O que a pessoa pode fazer com o post (a etapa é da tarefa).
function postCan(u:U,p:any){
  const c=taskCan(u,{stage:p.stage,category:p.category}),g=isTaskManager(u,p.category),open=p.stage!=='aprovada'&&p.approval!=='aprovado';
  const rv=has(u,'revisao')||g;
  return {
    briefing:c.editBase&&open,
    creation:(c.editCopy||(g&&open))&&p.approval!=='aprovado',
    media:(c.addVersion||(g&&open))&&p.approval!=='aprovado',
    refs:c.addRefs||(g&&open),
    manage:c.editBase,                                   // criar, duplicar, excluir posts
    mark:rv,                                             // marcar aprovado / rejeitado / cancelado
    send:c.share&&p.approval!=='aprovado',               // enviar este post para o cliente
    publish:(has(u,'publicacoes'))&&p.approval==='aprovado',
    comment:true,
  };
}

export async function GET(req:Request){
  const u=currentUser(req) as U|null;
  if(!canSeeTasks(u))return denied();
  const id=new URL(req.url).searchParams.get('id')||'';
  const p=await loadPost(u!,id);
  if(!p)return json({error:'Post não encontrado (ou fora da sua carteira).'},404);
  const db=database();
  const [versions,refs,comments,history,siblings,accounts]=await Promise.all([
    db.prepare('SELECT * FROM task_versions WHERE post_id=? ORDER BY version DESC').bind(id).all(),
    db.prepare('SELECT * FROM task_refs WHERE post_id=? ORDER BY created_at').bind(id).all(),
    db.prepare('SELECT * FROM task_comments WHERE post_id=? ORDER BY created_at').bind(id).all(),
    db.prepare('SELECT * FROM task_history WHERE post_id=? ORDER BY created_at DESC').bind(id).all(),
    db.prepare('SELECT id,title FROM task_posts WHERE task_id=? ORDER BY position,created_at').bind(p.task_id).all(),
    db.prepare('SELECT id,network,name,username FROM social_accounts WHERE client_id=?').bind(p.client_id).all(),
  ]);
  const pubs=(await db.prepare('SELECT id,format,due_at,created_by,created_at FROM publications WHERE post_id=? ORDER BY created_at DESC').bind(id).all()).results as any[];
  const targets=pubs.length?(await db.prepare(`SELECT id,publication_id,network,status,permalink,error FROM publication_targets WHERE publication_id IN (${pubs.map(()=>'?').join(',')})`).bind(...pubs.map(x=>x.id)).all()).results as any[]:[];
  return json({post:{...p,channels:parseList(p.channels),tags:parseList(p.tags),pub_manual:parseObj(p.pub_manual)},
    versions:versions.results,refs:refs.results,comments:(comments.results as any[]).map(c=>({...c,mentions:JSON.parse(c.mentions||'[]')})),history:history.results,
    siblings:siblings.results,accounts:accounts.results,profiles:await clientProfiles(p.client_id),
    publications:pubs.map(x=>({...x,targets:targets.filter(g=>g.publication_id===x.id)})),
    formats:POST_FORMATS,channels:POST_CHANNELS,can:postCan(u!,p)});
}

// Novo post na tarefa (ou duplicar um post).
export async function POST(req:Request){
  const u=currentUser(req) as U|null;
  if(!canSeeTasks(u)||!sameOrigin(req))return denied();
  const b:any=await req.json().catch(()=>({}));
  const db=database(),now=Date.now();
  const src=b.from?await loadPost(u!,String(b.from)):null;
  const t=await loadTask(u!,src?src.task_id:String(b.task_id||''));
  if(!t)return json({error:'Tarefa não encontrada.'},404);
  if(!taskCan(u!,t).editBase||t.stage==='aprovada')return denied('Só o gestor da tarefa cria posts, antes da aprovação.');
  const n:any=await db.prepare('SELECT COALESCE(MAX(position),-1)+1 AS n,COUNT(*) AS c FROM task_posts WHERE task_id=?').bind(t.id).first();
  if(n.c>=60)return json({error:'Limite de 60 posts por tarefa.'},400);
  const id=crypto.randomUUID();
  if(src){
    await db.prepare(`INSERT INTO task_posts (id,task_id,position,title,format,channels,paid,hide_sponsored,direction,caption,art_text,headline,publish_at,tags,created_by,created_at,updated_at)
      SELECT ?,task_id,?,substr(title||' (cópia)',1,160),format,channels,paid,hide_sponsored,direction,caption,art_text,headline,publish_at,tags,?,?,? FROM task_posts WHERE id=?`).bind(id,n.n,u!.id,now,now,src.id).run();
    await logTask(t.id,u,'post_criado',{reason:`Duplicou "${src.title}"`,post:id});
  }else{
    const title=s(b.title,160)||`Post ${n.c+1}`;
    const fmt=POST_FORMATS[b.format]?b.format:'feed';
    const ch=t.channels==='instagram'?['instagram']:t.channels==='facebook'?['facebook']:['instagram','facebook'];
    await db.prepare('INSERT INTO task_posts (id,task_id,position,title,format,channels,paid,publish_at,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id,t.id,n.n,title,fmt,JSON.stringify(ch),['campanha','video_campanha'].includes(t.category)?1:0,t.publish_date||'',u!.id,now,now).run();
    await logTask(t.id,u,'post_criado',{reason:`Criou "${title}"`,post:id});
  }
  await db.prepare('UPDATE tasks SET updated_at=? WHERE id=?').bind(now,t.id).run();
  return json({id});
}

export async function PATCH(req:Request){
  const u=currentUser(req) as U|null;
  if(!canSeeTasks(u)||!sameOrigin(req))return denied();
  const b:any=await req.json().catch(()=>({}));
  const p=await loadPost(u!,String(b.id||''));
  if(!p)return json({error:'Post não encontrado (ou fora da sua carteira).'},404);
  const can=postCan(u!,p),db=database(),now=Date.now();
  const touch=()=>db.prepare('UPDATE tasks SET updated_at=? WHERE id=?').bind(now,p.task_id).run();
  switch(b.action){
    case 'save':{
      const sets:string[]=[],args:any[]=[];
      if(can.briefing){
        if(typeof b.title==='string'){if(s(b.title,160).length<2)return json({error:'Dê um nome ao post.'},400);sets.push('title=?');args.push(s(b.title,160));}
        if(POST_FORMATS[b.format]){sets.push('format=?');args.push(b.format);}
        if(Array.isArray(b.channels)){sets.push('channels=?');args.push(JSON.stringify(b.channels.filter((x:any)=>POST_CHANNELS[x])));}
        if(b.paid!==undefined){sets.push('paid=?');args.push(b.paid?1:0);}
        if(b.hide_sponsored!==undefined){sets.push('hide_sponsored=?');args.push(b.hide_sponsored?1:0);}
        if(typeof b.direction==='string'){sets.push('direction=?');args.push(s(b.direction,4000));}
        if(typeof b.publish_at==='string'){sets.push('publish_at=?');args.push(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(b.publish_at)?b.publish_at:'');}
        if(Array.isArray(b.tags)){sets.push('tags=?');args.push(JSON.stringify(b.tags.map((x:any)=>s(x,40)).filter(Boolean).slice(0,12)));}
      }
      if(can.creation){
        if(typeof b.caption==='string'){sets.push('caption=?');args.push(s(b.caption,2200));}
        if(typeof b.art_text==='string'){sets.push('art_text=?');args.push(s(b.art_text,1000));}
        if(typeof b.headline==='string'){sets.push('headline=?');args.push(s(b.headline,200));}
      }
      if(!sets.length)return json({error:'Você não pode editar este post nesta etapa.'},403);
      await db.prepare(`UPDATE task_posts SET ${sets.join(',')},updated_at=? WHERE id=?`).bind(...args,now,p.id).run();
      await mirrorFirstPost(p.task_id);await touch();
      return json({ok:true,savedAt:now});
    }
    case 'version_add':{
      if(!can.media)return denied('Só o Design (ou o gestor, antes da aprovação) anexa a arte.');
      const url=cleanUrl(b.url);if(!url)return json({error:'Envie a arte/vídeo ou use um link https://.'},400);
      const n:any=await db.prepare('SELECT COALESCE(MAX(version),0)+1 AS n FROM task_versions WHERE post_id=?').bind(p.id).first();
      await db.prepare('INSERT INTO task_versions (id,task_id,version,url,kind,note,created_by,created_at,post_id) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(crypto.randomUUID(),p.task_id,n.n,url,b.kind==='video'?'video':'image',s(b.note,500),u!.name,now,p.id).run();
      await logTask(p.task_id,u,'versao',{reason:`${p.title}: versão ${n.n} anexada`,post:p.id});await touch();
      return json({ok:true,version:n.n});
    }
    case 'ref_add':{
      if(!can.refs)return denied('Nesta etapa não dá para adicionar anexos.');
      const url=cleanUrl(b.url);if(!url)return json({error:'Use um link https:// ou envie o arquivo.'},400);
      await db.prepare('INSERT INTO task_refs (id,task_id,kind,url,label,created_by,created_at,post_id) VALUES (?,?,?,?,?,?,?,?)')
        .bind(crypto.randomUUID(),p.task_id,['image','video','link'].includes(b.kind)?b.kind:'link',url,s(b.label,200),u!.name,now,p.id).run();
      return json({ok:true});
    }
    case 'ref_del':{
      if(!can.refs)return denied();
      await db.prepare('DELETE FROM task_refs WHERE id=? AND post_id=?').bind(String(b.ref_id||''),p.id).run();
      return json({ok:true});
    }
    case 'comment':{
      const body=s(b.body,3000);if(!body)return json({error:'Escreva o comentário.'},400);
      const people=(await db.prepare('SELECT id,name,access,areas FROM users WHERE active=1').all()).results as any[];
      const mentions=people.filter(pp=>(pp.access==='Administrador'||/"(gestao|trafego|copy|design|revisao)"/.test(pp.areas))&&body.toLowerCase().includes('@'+String(pp.name).toLowerCase())).map(pp=>pp.id);
      await db.prepare('INSERT INTO task_comments (id,task_id,author_id,author_name,body,mentions,created_at,post_id) VALUES (?,?,?,?,?,?,?,?)')
        .bind(crypto.randomUUID(),p.task_id,u!.id,u!.name,body,JSON.stringify(mentions),now,p.id).run();
      await touch();
      return json({ok:true,mentions:mentions.length});
    }
    // Marcar como aprovado / rejeitado / ajustes / cancelado / voltar para "não enviado".
    case 'decision':{
      if(!can.mark)return denied('Só o gestor ou a revisão marcam a aprovação do post.');
      const r=await postDecision(p.id,String(b.decision||''),String(b.comment||''),'equipe',u,true);
      return 'error' in r?json({error:r.error},r.status):json({ok:true});
    }
    // Canais sem integração (LinkedIn, Google, site, Meta Ads) ou publicados por fora: marca à mão.
    case 'mark_published':{
      if(!can.publish)return denied('O post precisa estar aprovado, e só quem tem acesso a Publicações marca.');
      const nets=(Array.isArray(b.networks)?b.networks:[b.network]).filter((n:any)=>MANUAL_NETS.includes(n));
      if(!nets.length)return json({error:'Escolha o canal.'},400);
      const m=parseObj(p.pub_manual);
      for(const n of nets){if(b.undo)delete m[n];else m[n]={at:now,by:u!.name};}
      await db.prepare('UPDATE task_posts SET pub_manual=?,updated_at=? WHERE id=?').bind(JSON.stringify(m),now,p.id).run();
      await logTask(p.task_id,u,'post_publicado',{reason:`${p.title}: ${b.undo?'desmarcado':'marcado como publicado'} em ${nets.join(', ')}`,post:p.id});
      return json({ok:true});
    }
    default:return json({error:'Ação inválida.'},400);
  }
}

export async function DELETE(req:Request){
  const u=currentUser(req) as U|null;
  if(!canSeeTasks(u)||!sameOrigin(req))return denied();
  const b:any=await req.json().catch(()=>({}));
  const p=await loadPost(u!,String(b.id||''));
  if(!p)return json({error:'Post não encontrado.'},404);
  if(!postCan(u!,p).manage||p.approval==='aprovado')return denied('Só o gestor exclui posts que ainda não foram aprovados.');
  const db=database();
  const n:any=await db.prepare('SELECT COUNT(*) AS c FROM task_posts WHERE task_id=?').bind(p.task_id).first();
  if(n.c<=1)return json({error:'A tarefa precisa ter pelo menos 1 post. Para tirar a tarefa, apague a tarefa.'},400);
  await db.batch([db.prepare('DELETE FROM task_versions WHERE post_id=?').bind(p.id),db.prepare('DELETE FROM task_refs WHERE post_id=?').bind(p.id),
    db.prepare('DELETE FROM task_comments WHERE post_id=?').bind(p.id),db.prepare('DELETE FROM task_posts WHERE id=?').bind(p.id)]);
  await logTask(p.task_id,u,'post_excluido',{reason:`Excluiu "${p.title}"`});
  await mirrorFirstPost(p.task_id);
  return json({ok:true});
}
