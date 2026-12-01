import {database} from './raw';
import {ensurePosts,postDecision} from './posts';

/* Resposta do cliente a uma TAREFA inteira (grade do mês e link individual antigo):
   aplica a mesma resposta a todos os posts da tarefa que estão aguardando o cliente.
   A resposta post a post fica em db/posts.ts (postDecision). */
export async function clientDecision(taskId:string,decision:string,comment:string,origem:string):Promise<{ok:true}|{error:string;status:number}>{
  await ensurePosts(taskId);
  const posts=(await database().prepare("SELECT id FROM task_posts WHERE task_id=? AND approval='aguardando' ORDER BY position").bind(taskId).all()).results as any[];
  if(!posts.length)return {error:'Este conteúdo já foi respondido. Obrigado!',status:409};
  let last:any={ok:true};
  for(const p of posts){last=await postDecision(p.id,decision,comment,origem,null);if('error' in last)return last;}
  return last;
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
