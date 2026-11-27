import {database} from '../../../db/raw';
import {currentUser,sameOrigin} from '../../../lib/auth';
import {calcularVariavel,cleanConfig,saveVariavelConfig,variavelConfig} from '../../../db/variavel';

/* Variável da equipe.
   GET ?mes=AAAA-MM   → resultado do mês de referência (direção vê todos; os outros, só o próprio e a própria carteira)
   GET ?config=1      → valores, prazos e heads cadastrados (+ lista da equipe para escolher os heads)
   PUT {valores,prazos,heads} → salva o cadastro do variável (só administrador) */
const json=(d:any,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
const veTodos=(u:any)=>u.admin||u.areas.includes('financeiro')||u.areas.includes('equipe');

export async function GET(req:Request){
  const u=currentUser(req);if(!u)return json({error:'Sem sessão.'},401);
  const q=new URL(req.url).searchParams;
  if(q.get('config')){
    const equipe=u.admin?(await database().prepare("SELECT id,name,access FROM users WHERE active=1 ORDER BY name").all()).results:[];
    return json({config:await variavelConfig(),podeEditar:u.admin,equipe});
  }
  const mes=/^\d{4}-\d{2}$/.test(q.get('mes')||'')?q.get('mes')!:new Date().toISOString().slice(0,7);
  const r=await calcularVariavel(mes);
  const todos=veTodos(u);
  return json({...r,todos,
    pessoas:todos?r.pessoas:r.pessoas.filter(p=>p.id===u.id),
    carteiras:todos?r.carteiras:r.carteiras.filter(k=>k.membros.some(m=>m.id===u.id))});
}

export async function PUT(req:Request){
  const u=currentUser(req);
  if(!u?.admin||!sameOrigin(req))return json({error:'Só um administrador altera o cadastro do variável.'},403);
  const c=cleanConfig(await req.json().catch(()=>({})));
  if(typeof c==='string')return json({error:c},400);
  await saveVariavelConfig(c);
  return json({ok:true,config:c});
}
