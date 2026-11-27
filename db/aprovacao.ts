import {database} from './raw';
import {logTask} from './tarefas';
import {taskApproved} from './ciclos';

/* Resposta do cliente a um conteúdo (pelo link do lote, da grade do mês ou do link individual).
   aprovar  → Aprovada (vai para Publicações / subir na campanha)
   ajustes  → volta para a Aprovação interna com o comentário do cliente
   reprovar → volta para a Aprovação interna com o motivo (obrigatório)
   Só responde se o conteúdo ainda está aguardando o cliente. */
export async function clientDecision(taskId:string,decision:string,comment:string,origem:string):Promise<{ok:true}|{error:string;status:number}>{
  const db=database(),now=Date.now();
  comment=String(comment||'').trim().slice(0,2000);
  if(decision==='aprovar'){
    const r=await db.prepare("UPDATE tasks SET stage='aprovada',client_status='aprovada',client_feedback=?,updated_at=? WHERE id=? AND stage='cliente'").bind(comment,now,taskId).run();
    if(!r.meta.changes)return {error:'Este conteúdo já foi respondido. Obrigado!',status:409};
    await logTask(taskId,null,'aprovada',{from:'cliente',to:'aprovada',reason:comment||`Aprovado pelo cliente (${origem}).`});
    await taskApproved(taskId);
    return {ok:true};
  }
  if(decision==='ajustes'||decision==='reprovar'){
    const reprova=decision==='reprovar';
    if(comment.length<(reprova?5:3))return {error:reprova?'Conte o motivo e o que precisa mudar.':'Conte o que você gostaria de ajustar.',status:400};
    const st=reprova?'reprovada':'ajustes';
    const r=await db.prepare("UPDATE tasks SET stage='revisao',client_status=?,client_feedback=?,updated_at=? WHERE id=? AND stage='cliente'").bind(st,comment,now,taskId).run();
    if(!r.meta.changes)return {error:'Este conteúdo já foi respondido. Obrigado!',status:409};
    await logTask(taskId,null,reprova?'cliente_reprovou':'cliente_ajustes',{from:'cliente',to:'revisao',reason:comment});
    return {ok:true};
  }
  return {error:'Escolha aprovar, pedir ajuste ou reprovar.',status:400};
}

// Nome, @ e foto do perfil do cliente (das contas conectadas), para a prévia do post parecer o Instagram/Facebook dele.
export async function clientProfiles(clientId:string){
  const rows=(await database().prepare("SELECT network,name,username,picture FROM social_accounts WHERE client_id=?").bind(clientId).all()).results as any[];
  const pick=(net:string)=>{const r=rows.find(x=>String(x.network).toLowerCase().includes(net));return r?{name:r.name||'',username:r.username||'',picture:/^https:\/\//.test(r.picture||'')?r.picture:''}:null;};
  return {instagram:pick('insta'),facebook:pick('face')};
}

// Situação do conteúdo como o cliente vê.
export const clientView=(t:{stage:string;client_status:string})=>
  t.stage==='aprovada'?'aprovada':t.stage==='cliente'?'aguardando':t.client_status==='reprovada'?'reprovada':t.client_status==='ajustes'?'ajustes':'producao';
