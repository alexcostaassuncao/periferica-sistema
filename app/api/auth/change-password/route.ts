import {database} from '../../../../db/raw';
import {currentUser,hashPassword,passwordVersion,sameOrigin,verifyPassword} from '../../../../lib/auth';
import {sessionCookie,signSession} from '../../../../lib/session';

/* A pessoa cria a própria senha (obrigatório no primeiro acesso com senha provisória).
   Trocar a senha invalida as outras sessões; esta recebe uma sessão nova. */
const json=(d:any,s=200,h:Record<string,string>={})=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store',...h}});

export async function POST(req:Request){
  const u=currentUser(req);
  if(!u||!sameOrigin(req))return json({error:'Sua sessão expirou. Entre novamente.'},401);
  if(u.id==='admin'||u.id==='local-test')return json({error:'Este acesso não tem senha no cadastro.'},400);
  const p:any=await req.json().catch(()=>({}));
  const password=String(p.password||''),current=String(p.current||'');
  if(password.length<8||password.length>128)return json({error:'A senha precisa ter pelo menos 8 caracteres.'},400);
  if(!/[a-zA-Z]/.test(password)||!/\d/.test(password))return json({error:'Use letras e números na senha.'},400);
  const db=database();
  const row:any=await db.prepare('SELECT password_hash FROM users WHERE id=? AND active=1').bind(u.id).first();
  if(!row)return json({error:'Cadastro não encontrado.'},404);
  if(!await verifyPassword(current,row.password_hash))return json({error:'A senha atual (provisória) está incorreta.'},400);
  if(await verifyPassword(password,row.password_hash))return json({error:'A nova senha precisa ser diferente da provisória.'},400);
  const hash=await hashPassword(password);
  await db.prepare('UPDATE users SET password_hash=?,must_change_password=0 WHERE id=?').bind(hash,u.id).run();
  const token=await signSession({uid:u.id,m:'db',pv:await passwordVersion(hash)});
  return json({ok:true},200,{'Set-Cookie':sessionCookie(token)});
}
