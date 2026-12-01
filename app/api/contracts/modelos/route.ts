import {canAccess} from '../../../../lib/auth';
import {MODELOS,PLANOS,type Modelo} from '../../../../lib/contratos/modelos';

// Cadastros → Modelos de contrato: o texto de cada modelo, com os campos em branco (____) que o contrato preenche.
export async function GET(req:Request){
  if(!canAccess(req,'contratos'))return Response.json({error:'Você não tem acesso aos contratos.'},{status:403});
  const modelos=(Object.keys(MODELOS) as Modelo[]).map(k=>{
    let texto:string[]=[];try{texto=MODELOS[k].montar({});}catch{texto=['(não foi possível montar a prévia deste modelo)'];}
    return {key:k,nome:MODELOS[k].nome,texto};
  });
  return Response.json({modelos,planos:Object.keys(PLANOS)},{headers:{'Cache-Control':'no-store'}});
}
