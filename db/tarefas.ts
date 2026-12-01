import {database} from './raw';

/* Fluxo da tarefa (o MESMO registro do começo ao fim), igual para Gestão (social media) e Tráfego (campanha):
   briefing (gestao) → copy → revisão da copy → [videomaker] → design → aprovação interna (revisao) → aprovação do cliente → aprovada
   - Revisão da copy: aprova (segue para o Design ou Videomaker) ou devolve para o Copy com motivo.
   - Aprovação interna (gestor da carteira): libera para o cliente ou devolve para Design/Videomaker/Copy com motivo.
   - Cliente: aprova, pede ajuste ou reprova (com motivo). Ajuste e reprovação voltam para a aprovação interna,
     onde o gestor encaminha para quem corrige. Aprovada vai para Publicações (Gestão) ou para subir na campanha (Tráfego). */

export const STAGES=['gestao','copy','rev_copy','video','design','revisao','cliente','aprovada'] as const;
export const STAGE_LABEL:Record<string,string>={gestao:'Briefing',copy:'Copy',rev_copy:'Revisão da copy',video:'Videomaker',design:'Design',revisao:'Aprovação interna',cliente:'Aprovação do cliente',aprovada:'Aprovada'};
export const CATEGORIES=['social','campanha','video_organico','video_campanha','projeto'],FORMATS=['feed','stories','reels'],CHANNELS=['instagram','facebook','ambos'];
// Linha de serviço de cada categoria: Gestão (social media), Tráfego (campanha) ou Projetos (site, e-commerce, catálogo, branding).
export const LINE_CATEGORIES:Record<string,string[]>={gestao:['social','video_organico'],trafego:['campanha','video_campanha'],projeto:['projeto']};
export const lineOf=(category:string)=>LINE_CATEGORIES.trafego.includes(category)?'trafego':category==='projeto'?'projeto':'gestao';
// Papel da equipe do cliente que recebe a tarefa em cada etapa (para sugerir o responsável).
export const STAGE_ROLE:Record<string,string>={copy:'copy',rev_copy:'consultora',video:'video',design:'design',revisao:'consultora',gestao:'consultora'};
// Retorno do cliente que pede correção (ajuste ou reprovação com motivo).
export const CLIENT_RETURN=['ajustes','reprovada'];

export type U={id:string;name:string;admin:boolean;access:string;areas:string[];squads:string[]};
const has=(u:U,a:string)=>u.admin||u.areas.includes(a);
export const TASK_AREAS=['gestao','trafego','copy','design','revisao'];
export const canSeeTasks=(u:U|null)=>!!u&&TASK_AREAS.some(a=>has(u,a));
// Quem faz o papel de gestor da tarefa: a Gestão em qualquer tarefa; o Tráfego nas tarefas de campanha.
export const isTaskManager=(u:U,category:string)=>has(u,'gestao')||(has(u,'trafego')&&lineOf(category)==='trafego');
export const canCreateTasks=(u:U|null)=>!!u&&(has(u,'gestao')||has(u,'trafego'));

/* Regra de carteira: quem tem carteiras (C1, C2...) no cadastro vê os clientes dessas carteiras,
   os clientes em que está na equipe interna, as tarefas em que é responsável e os clientes ainda SEM carteira
   (para ninguém perder um cliente novo de vista). Usuário sem carteira no cadastro = vê todos. */
export function visibilitySql(u:U,alias='t'){
  if(u.admin||!u.squads.length)return {sql:'1=1',args:[] as any[]};
  return {
    sql:`(COALESCE(c.squad,'')='' OR c.squad IN (${u.squads.map(()=>'?').join(',')}) OR EXISTS (SELECT 1 FROM client_team ct WHERE ct.client_id=c.id AND ct.user_id=?) OR ${alias}.responsible_id=? OR ${alias}.assignee_id=? OR ${alias}.created_by=?)`,
    args:[...u.squads,u.id,u.id,u.id,u.id],
  };
}

// O que o usuário pode fazer com a tarefa na etapa atual (validado no servidor; a tela só esconde botões).
export function taskCan(u:U,t:any){
  const g=isTaskManager(u,t.category),cp=has(u,'copy'),ds=has(u,'design'),rv=has(u,'revisao')||g;
  const s=t.stage,video=String(t.category).startsWith('video');
  return {
    editBase:g&&s!=='aprovada',                                      // título, descrição, estratégia, prazo, formato...
    editCopy:((cp||g)&&['gestao','copy'].includes(s))||(rv&&s==='rev_copy'), // texto da arte, legenda, roteiro (a revisão corrige detalhes)
    addRefs:(cp||g)&&['gestao','copy','rev_copy','video','design'].includes(s),
    addVersion:ds&&['video','design'].includes(s),
    sendCopy:g&&s==='gestao',                                        // briefing → copy
    sendRevCopy:(cp||g)&&s==='copy',                                 // copy → revisão da copy
    sendVideo:rv&&s==='rev_copy'&&video,                             // revisão da copy aprovada → videomaker
    sendDesign:(rv&&s==='rev_copy')||(ds&&s==='video'),              // revisão da copy aprovada (ou vídeo pronto) → design
    sendReview:ds&&['video','design'].includes(s),                   // design → aprovação interna
    adjust:rv&&['rev_copy','revisao'].includes(s),                   // devolve com motivo
    share:rv&&['revisao','cliente'].includes(s),                     // envia para aprovação do cliente
    clientResult:rv&&s==='cliente',
    approveManual:rv&&['revisao','cliente'].includes(s),             // aprovar sem esperar o cliente
    comment:true,
    delete:g&&s==='gestao',
  };
}

export async function logTask(taskId:string,u:{id:string;name:string}|null,action:string,o:{from?:string;to?:string;toUser?:string;reason?:string;post?:string}={}){
  await database().prepare('INSERT INTO task_history (id,task_id,action,from_stage,to_stage,to_user,reason,by_id,by_name,created_at,post_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),taskId,action,o.from||'',o.to||'',o.toUser||'',(o.reason||'').slice(0,2000),u?.id||'',u?.name||'Cliente',Date.now(),o.post||null).run();
}

// Link https permitido para referências e entregas (Cloudinary ou link público). Imagens pequenas podem vir embutidas (sem Cloudinary).
export function cleanUrl(v:unknown){
  const u=String(v||'').trim();
  if(/^https:\/\/[^\s]+$/.test(u)&&u.length<=1500)return u;
  if(/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(u)&&u.length<=900_000)return u;
  return '';
}
