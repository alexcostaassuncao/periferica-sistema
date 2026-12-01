import {database} from '../../../db/raw';
import {currentUser,sameOrigin} from '../../../lib/auth';
import {CATEGORIES,canSeeTasks,type U} from '../../../db/tarefas';
import {cleanItems,expand,listTemplates,monthTitle} from '../../../db/modelos';
import {weeksOf} from '../../../db/entregas';
import {isMonth} from '../../../db/ciclos';

/* Modelos de tarefa.
   GET                       lista (quem trabalha com tarefas) · ?todos=1 inclui os desativados
   GET ?mes=YYYY-MM          semanas do mês · com &items=[...] (&weeks=N) devolve a prévia dos posts
   PUT {id?,name,...}        cria ou altera (administrador ou Gestão)
   DELETE {id}               apaga (administrador ou Gestão) */
const json=(d:any,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
const canEdit=(u:U)=>u.admin||u.areas.includes('gestao');

export async function GET(req:Request){
  const u=currentUser(req) as U|null;
  if(!canSeeTasks(u))return json({error:'Você não tem acesso às tarefas.'},403);
  const q=new URL(req.url).searchParams,mes=q.get('mes')||'';
  if(isMonth(mes)){
    const w=await weeksOf(mes),weeks=Math.max(1,Math.min(6,Number(q.get('weeks'))||w.weeks));
    let items:any=[];try{items=cleanItems(JSON.parse(q.get('items')||'[]'));}catch{}
    return json({month:mes,weeks,defaultWeeks:w.weeks,custom:w.custom,posts:items.length?expand(items,mes,weeks):[],title:monthTitle(q.get('title')||'',mes)});
  }
  return json({templates:await listTemplates(q.get('todos')==='1'),canEdit:canEdit(u!)});
}

export async function PUT(req:Request){
  const u=currentUser(req) as U|null;
  if(!u||!canEdit(u)||!sameOrigin(req))return json({error:'Só o administrador ou a Gestão alteram os modelos.'},403);
  const p:any=await req.json().catch(()=>({}));
  const name=String(p.name||'').trim().slice(0,120);if(name.length<3)return json({error:'Dê um nome ao modelo.'},400);
  const items=cleanItems(p.items);if(!items.length)return json({error:'Coloque ao menos um tipo de post com quantidade.'},400);
  const cat=CATEGORIES.includes(p.category)?p.category:'social',now=Date.now(),db=database();
  const vals=[name,cat,String(p.title||'').trim().slice(0,160),String(p.description||'').trim().slice(0,2000),JSON.stringify(items),p.active===false?0:1];
  if(p.id){
    const r=await db.prepare('UPDATE task_templates SET name=?,category=?,title=?,description=?,items=?,active=?,updated_at=? WHERE id=?').bind(...vals,now,String(p.id)).run();
    if(!r.meta.changes)return json({error:'Modelo não encontrado.'},404);
    return json({id:p.id});
  }
  const id=crypto.randomUUID();
  await db.prepare('INSERT INTO task_templates (id,name,category,title,description,items,active,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id,...vals,u.name,now,now).run();
  return json({id});
}

export async function DELETE(req:Request){
  const u=currentUser(req) as U|null;
  if(!u||!canEdit(u)||!sameOrigin(req))return json({error:'Só o administrador ou a Gestão alteram os modelos.'},403);
  const p:any=await req.json().catch(()=>({}));
  await database().prepare('DELETE FROM task_templates WHERE id=?').bind(String(p.id||'')).run();
  return json({ok:true});
}
