import {database} from './raw';
import {addMonths} from './ciclos';

/* Variável da equipe, calculado com o que já está registrado no sistema.
   Mês de referência R (o mês em que o trabalho acontece) avalia o planejamento da competência R+1.
   Ex.: variável de dezembro = planejamento de janeiro:
     reuniões com os clientes de 20/11 a 01/12 · copys até 10/12 · artes até 25/12 · nenhum cancelamento em dezembro.
   Regras (definidas com a direção):
     - O variável é da CARTEIRA (C1, C2, C3): cada critério batido soma no valor do time e cada pessoa da carteira
       (consultora, copy, designer) recebe o valor do time. Se um critério falha, todos perdem aquela parte.
     - Entregas: tudo ou nada (atrasou uma, a carteira não ganha o critério).
     - Sem cancelamento: conta no mês em que o cliente cancelou.
     - Tráfego: um valor total dividido pela proporção de clientes que cada pessoa atende no mês
       (o tráfego de cada cliente vem da ficha do cliente → Equipe).
     - Heads (Design, Tráfego, Projetos): recebem pelo resultado da área. */

export type Prazo={mes:number;dia:number};
export type VariavelConfig={
  valores:{reunioes:number;copy:number;design:number;cancelamento:number;trafego_total:number;head_design:number;head_trafego:number;head_projetos:number};
  prazos:{reuniao_inicio:Prazo;reuniao_fim:Prazo;copy_fim:Prazo;design_fim:Prazo};
  heads:{design:string;trafego:string;projetos:string};
};
export const VARIAVEL_PADRAO:VariavelConfig={
  valores:{reunioes:100,copy:100,design:100,cancelamento:200,trafego_total:400,head_design:0,head_trafego:0,head_projetos:0},
  prazos:{reuniao_inicio:{mes:-2,dia:20},reuniao_fim:{mes:-1,dia:1},copy_fim:{mes:-1,dia:10},design_fim:{mes:-1,dia:25}},
  heads:{design:'',trafego:'',projetos:''},
};
// Heads sugeridos enquanto não forem escolhidos no cadastro.
const HEAD_EMAIL:Record<string,string>={design:'alexcosta@periferica.me',trafego:'lucasvenson@periferica.me',projetos:'shaddaimuriel@periferica.me'};
const KEY='variavel-config';

export async function variavelConfig():Promise<VariavelConfig>{
  const db=database();
  const row:any=await db.prepare('SELECT payload FROM app_state WHERE id=?').bind(KEY).first();
  let saved:any={};try{saved=JSON.parse(row?.payload||'{}');}catch{}
  const heads={...VARIAVEL_PADRAO.heads,...saved.heads};
  for(const k of ['design','trafego','projetos'] as const)if(!heads[k]&&saved.heads?.[k]===undefined){
    const u:any=await db.prepare('SELECT id FROM users WHERE lower(email)=? AND active=1').bind(HEAD_EMAIL[k]).first();
    if(u)heads[k]=u.id;
  }
  return {valores:{...VARIAVEL_PADRAO.valores,...saved.valores},prazos:{...VARIAVEL_PADRAO.prazos,...saved.prazos},heads};
}

export function cleanConfig(p:any):VariavelConfig|string{
  const v=p?.valores||{},z=p?.prazos||{},h=p?.heads||{},out:any={valores:{},prazos:{},heads:{}};
  for(const k of Object.keys(VARIAVEL_PADRAO.valores)){
    const n=Number(v[k]??0);if(!Number.isFinite(n)||n<0||n>100000)return 'Valor inválido.';out.valores[k]=Math.round(n*100)/100;
  }
  for(const k of Object.keys(VARIAVEL_PADRAO.prazos)){
    const mes=Number(z[k]?.mes),dia=Number(z[k]?.dia);
    if(![-3,-2,-1,0].includes(mes)||!Number.isInteger(dia)||dia<1||dia>31)return 'Prazo inválido.';out.prazos[k]={mes,dia};
  }
  for(const k of Object.keys(VARIAVEL_PADRAO.heads))out.heads[k]=String(h[k]||'').slice(0,60);
  const c=out as VariavelConfig,ord=(x:Prazo)=>x.mes*100+x.dia;
  if(!(ord(c.prazos.reuniao_inicio)<=ord(c.prazos.reuniao_fim)&&ord(c.prazos.reuniao_fim)<=ord(c.prazos.copy_fim)&&ord(c.prazos.copy_fim)<=ord(c.prazos.design_fim)))
    return 'Os prazos precisam seguir a ordem: reuniões → copy → design.';
  return c;
}
export async function saveVariavelConfig(c:VariavelConfig){
  await database().prepare('INSERT INTO app_state (id,payload) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').bind(KEY,JSON.stringify(c)).run();
}

// Data (AAAA-MM-DD) de um prazo para a competência; o dia é limitado ao último dia do mês.
export function prazoData(comp:string,p:Prazo){
  const m=addMonths(comp,p.mes),[y,mm]=m.split('-').map(Number),last=new Date(y,mm,0).getDate();
  return m+'-'+String(Math.min(p.dia,last)).padStart(2,'0');
}
// Fim do dia no horário de Brasília (o servidor roda em UTC).
const fimDoDia=(d:string)=>Date.parse(d+'T23:59:59-03:00');
export function janelas(comp:string,c:VariavelConfig){
  const P=c.prazos;
  return {reuniao_inicio:prazoData(comp,P.reuniao_inicio),reuniao_fim:prazoData(comp,P.reuniao_fim),copy_fim:prazoData(comp,P.copy_fim),design_fim:prazoData(comp,P.design_fim)};
}

type Item={title:string;client:string;detail:string};
export type Status='ok'|'perdeu'|'andamento'|'sem';
export type Criterio={key:string;label:string;valor:number;status:Status;resumo:string;prazo:string;faltando:Item[]};
// Quanto já está garantido e quanto ainda dá para ganhar num conjunto de critérios.
const soma=(cs:Criterio[],st:Status[])=>cs.filter(k=>st.includes(k.status)).reduce((a,k)=>a+k.valor,0);

export async function calcularVariavel(ref:string){
  const db=database(),c=await variavelConfig(),comp=addMonths(ref,1),J=janelas(comp,c),agora=Date.now();
  const refIni=ref+'-01',refFim=prazoData(ref,{mes:0,dia:31});
  const users=((await db.prepare("SELECT id,name,access,squads FROM users WHERE active=1 ORDER BY name").all()).results as any[])
    .map(u=>({...u,squads:String(u.squads||'').split(/[,\s]+/).filter((x:string)=>/^C\d$/.test(x))}));
  const cycles=(await db.prepare(`SELECT y.client_id,c.name AS client,c.squad,m.date AS meeting_date
    FROM client_cycles y JOIN clients c ON c.id=y.client_id LEFT JOIN meetings m ON m.id=y.meeting_id WHERE y.month=?`).bind(comp).all()).results as any[];
  const tasks=(await db.prepare(`SELECT t.id,t.title,t.stage,t.category,c.name AS client,c.squad FROM tasks t JOIN clients c ON c.id=t.client_id
    WHERE t.plan_month=? AND t.category<>'projeto'`).bind(comp).all()).results as any[];
  const hist=tasks.length?(await db.prepare(`SELECT task_id,from_stage,to_stage,created_at FROM task_history WHERE action='enviada' AND task_id IN (SELECT id FROM tasks WHERE plan_month=?)`).bind(comp).all()).results as any[]:[];
  const canceled=(await db.prepare("SELECT name,squad,service_end FROM clients WHERE service_end LIKE ?").bind(ref+'-%').all()).results as any[];
  // Clientes ativos no mês com tráfego definido na ficha (Equipe → Tráfego).
  const traf=(await db.prepare(`SELECT ct.user_id,c.name FROM client_team ct JOIN clients c ON c.id=ct.client_id
    WHERE ct.role='trafego' AND ct.user_id<>'' AND c.status<>'inativo' AND (COALESCE(c.service_start,'')='' OR c.service_start<=?) AND (COALESCE(c.service_end,'')='' OR c.service_end>=?)`).bind(refFim,refIni).all()).results as any[];
  const first=(t:any,from:string[],to:string[])=>{const h=hist.filter(x=>x.task_id===t.id&&from.includes(x.from_stage)&&to.includes(x.to_stage)).map(x=>x.created_at);return h.length?Math.min(...h):null;};
  const LATER_COPY=['rev_copy','video','design','revisao','cliente','aprovada'],LATER_DESIGN=['revisao','cliente','aprovada'];
  const dt=(d:string)=>d.split('-').reverse().join('/');

  function entregas(key:'copy'|'design',list:any[]):Criterio{
    const prazo=key==='copy'?J.copy_fim:J.design_fim,limite=fimDoDia(prazo),valor=c.valores[key];
    const label=key==='copy'?'Copys entregues no prazo':'Artes entregues no prazo';
    if(!list.length)return {key,label,valor,status:'sem',resumo:'Nenhuma entrega planejada nesta competência.',prazo,faltando:[]};
    const falt:Item[]=[];
    for(const t of list){
      const quando=key==='copy'?first(t,['copy'],LATER_COPY):first(t,['design','video'],['revisao']);
      const passou=(key==='copy'?LATER_COPY:LATER_DESIGN).includes(t.stage);
      if(quando!==null&&quando<=limite)continue;
      if(quando===null&&passou)continue; // tarefa antiga sem registro de envio: já passou da etapa
      falt.push({title:t.title,client:t.client,detail:quando?`entregue em ${new Date(quando).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}, depois do prazo`:'ainda não entregue'});
    }
    const status:Status=!falt.length?'ok':agora<=limite&&falt.every(f=>f.detail==='ainda não entregue')?'andamento':'perdeu';
    return {key,label,valor,status,prazo,faltando:falt,resumo:`${list.length-falt.length} de ${list.length} ${key==='copy'?'copys':'artes'} entregues até ${dt(prazo)}.`};
  }
  function reunioes(list:any[]):Criterio{
    const valor=c.valores.reunioes,prazo=J.reuniao_fim,label='Reuniões de planejamento';
    if(!list.length)return {key:'reunioes',label,valor,status:'sem',resumo:'Nenhum cliente com ciclo nesta competência.',prazo,faltando:[]};
    const falt:Item[]=list.filter(y=>!(y.meeting_date&&y.meeting_date>=J.reuniao_inicio&&y.meeting_date<=J.reuniao_fim))
      .map(y=>({title:'Reunião de planejamento',client:y.client,detail:y.meeting_date?`reunião em ${dt(y.meeting_date)}, fora da janela`:'sem reunião ligada ao ciclo'}));
    const status:Status=!falt.length?'ok':agora<=fimDoDia(prazo)?'andamento':'perdeu';
    return {key:'reunioes',label,valor,status,prazo,faltando:falt,resumo:`${list.length-falt.length} de ${list.length} clientes com reunião entre ${dt(J.reuniao_inicio)} e ${dt(J.reuniao_fim)}.`};
  }
  function cancelamento(squad:string):Criterio{
    const valor=c.valores.cancelamento,prazo=refFim,cs=canceled.filter(x=>x.squad===squad);
    const status:Status=cs.length?'perdeu':agora<fimDoDia(prazo)?'andamento':'ok';
    return {key:'cancelamento',label:'Sem cancelamento na carteira',valor,status,prazo,
      faltando:cs.map(x=>({title:'Cancelamento',client:x.name,detail:`contrato encerrado em ${dt(x.service_end)}`})),
      resumo:cs.length?`${cs.length} cliente(s) da carteira cancelaram no mês.`:'Nenhum cliente da carteira cancelou no mês.'};
  }

  // ---------- Carteiras (o time) ----------
  const squads=[...new Set([...users.flatMap(u=>u.squads),...cycles.map(y=>y.squad).filter(Boolean)])].filter(s=>/^C\d$/.test(s)).sort();
  const carteiras=squads.map(sq=>{
    const inSq=(x:any)=>x.squad===sq;
    const criterios=[reunioes(cycles.filter(inSq)),entregas('copy',tasks.filter(inSq)),entregas('design',tasks.filter(inSq)),cancelamento(sq)];
    const membros=users.filter(u=>u.squads.includes(sq)&&['Consultora','Copy','Design'].includes(u.access)).map(u=>({id:u.id,name:u.name,access:u.access}));
    return {squad:sq,criterios,membros,garantido:soma(criterios,['ok']),possivel:soma(criterios,['ok','andamento']),
      maximo:criterios.filter(k=>k.status!=='sem').reduce((a,k)=>a+k.valor,0)};
  }).filter(k=>k.membros.length);

  type Pessoa={id:string;name:string;access:string;papel:string;squads:string[];criterios:Criterio[];garantido:number;possivel:number;maximo:number;nota:string};
  const pessoas:Pessoa[]=[];
  // Cada pessoa da carteira recebe o valor do time.
  for(const u of users){
    const minhas=carteiras.filter(k=>k.membros.some(m=>m.id===u.id));
    if(!minhas.length)continue;
    pessoas.push({id:u.id,name:u.name,access:u.access,papel:'Carteira '+minhas.map(k=>k.squad).join(', '),squads:minhas.map(k=>k.squad),
      criterios:minhas.flatMap(k=>k.criterios.map(x=>({...x,label:(minhas.length>1?k.squad+' · ':'')+x.label}))),
      garantido:minhas.reduce((a,k)=>a+k.garantido,0),possivel:minhas.reduce((a,k)=>a+k.possivel,0),maximo:minhas.reduce((a,k)=>a+k.maximo,0),
      nota:'Valor do time: todos da carteira recebem o mesmo.'});
  }
  // ---------- Tráfego: valor total dividido pela proporção de clientes ----------
  const porPessoa=new Map<string,string[]>();for(const t of traf)porPessoa.set(t.user_id,[...(porPessoa.get(t.user_id)||[]),t.name]);
  const totalClientes=traf.length,fimMes=fimDoDia(refFim);
  for(const u of users.filter(x=>x.access==='Tráfego')){
    const cl=porPessoa.get(u.id)||[],parte=totalClientes?Math.round(c.valores.trafego_total*cl.length/totalClientes*100)/100:0;
    const k:Criterio={key:'trafego',label:'Participação no tráfego',valor:parte,status:!cl.length?'sem':agora<fimMes?'andamento':'ok',prazo:refFim,faltando:[],
      resumo:cl.length?`${cl.length} de ${totalClientes} clientes do tráfego no mês (${(Math.round(cl.length/totalClientes*1000)/10).toLocaleString('pt-BR')}% de ${brl(c.valores.trafego_total)}).`
        :'Nenhum cliente com esta pessoa no tráfego (ficha do cliente → Equipe → Tráfego).'};
    pessoas.push({id:u.id,name:u.name,access:u.access,papel:'Tráfego',squads:[],criterios:[k],garantido:k.status==='ok'?parte:0,possivel:k.status==='sem'?0:parte,maximo:parte,
      nota:'Dividido pela quantidade de clientes que cada pessoa do tráfego atende no mês.'});
  }
  // ---------- Heads: pelo resultado da área ----------
  const avaliadas=(key:string)=>carteiras.map(k=>k.criterios.find(x=>x.key===key)!).filter(x=>x&&x.status!=='sem');
  const HEADS:[keyof VariavelConfig['heads'],string,keyof VariavelConfig['valores']][]=[['design','Head de Design','head_design'],['trafego','Head de Tráfego','head_trafego'],['projetos','Head de Projetos','head_projetos']];
  for(const [area,label,vk] of HEADS){
    const uid=c.heads[area];const u=users.find(x=>x.id===uid);if(!u)continue;
    const valor=c.valores[vk];let k:Criterio;
    if(area==='design'){
      const av=avaliadas('design'),ok=av.filter(x=>x.status==='ok').length,and=av.filter(x=>x.status==='andamento').length;
      const parte=av.length?Math.round(valor*ok/av.length*100)/100:0,poss=av.length?Math.round(valor*(ok+and)/av.length*100)/100:0;
      k={key:'head',label:'Artes no prazo em todas as carteiras',valor:poss,status:!av.length?'sem':and?'andamento':ok?'ok':'perdeu',prazo:J.design_fim,faltando:[],
        resumo:av.length?`${ok} de ${av.length} carteiras com todas as artes no prazo (proporcional de ${brl(valor)}).`:'Nenhuma carteira com artes nesta competência.'};
      pessoas.push({id:u.id,name:u.name,access:u.access,papel:label,squads:[],criterios:[k],garantido:parte,possivel:poss,maximo:valor,nota:valor?'':'Valor ainda não cadastrado em Cadastros → Variável.'});
    }else{
      // Tráfego e Projetos ainda sem metas da área no sistema: valor cheio se cadastrado.
      k={key:'head',label:area==='trafego'?'Resultado do tráfego':'Resultado de projetos',valor,status:valor?(agora<fimMes?'andamento':'ok'):'sem',prazo:refFim,faltando:[],
        resumo:valor?'Metas da área ainda serão definidas; por enquanto vale o valor cadastrado.':'Valor ainda não cadastrado em Cadastros → Variável.'};
      pessoas.push({id:u.id,name:u.name,access:u.access,papel:label,squads:[],criterios:[k],garantido:k.status==='ok'?valor:0,possivel:valor,maximo:valor,nota:''});
    }
  }
  return {ref,comp,janelas:J,config:c,carteiras,pessoas,trafegoClientes:totalClientes};
}
const brl=(v:number)=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
