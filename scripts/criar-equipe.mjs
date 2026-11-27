// Cria (ou atualiza) os usuários da equipe Periférica, cada um com o email @periferica.me.
//   SENHA_PADRAO=... npm run equipe:criar               → banco local (ou o Turso, se TURSO_DATABASE_URL estiver definida)
//   SENHA_PADRAO=... npm run equipe:criar -- --dry-run  → só mostra o que faria
// Quem é NOVO recebe a senha padrão como provisória e precisa criar a própria senha no primeiro acesso.
// Quem JÁ EXISTE tem perfil e carteira atualizados, mas a senha não é mexida (use --resetar-senha para voltar à padrão).
// A senha padrão NÃO fica gravada aqui: passe pela variável SENHA_PADRAO.
import {createClient} from '@libsql/client';

const DRY=process.argv.includes('--dry-run'),RESET=process.argv.includes('--resetar-senha');
const SENHA=process.env.SENHA_PADRAO||'';
if(!DRY&&SENHA.length<6){console.error('✖ Defina SENHA_PADRAO (a senha provisória da equipe).');process.exit(1);}

// Mesmas áreas dos perfis em lib/access.ts (PROFILES). Administrador vê tudo.
const AREAS={
  Administrador:[],
  Consultora:['clientes','onboarding','gestao','revisao','publicacoes','agenda'],
  Copy:['copy','agenda'],
  Design:['design','agenda'],
  Videomaker:['design','agenda'],
  'Tráfego':['trafego','publicacoes','agenda'],
  Projetos:['projetos','onboarding','clientes','agenda'],
};
// [nome, email, perfil, função, carteira]
const EQUIPE=[
  ['Alex Costa','alexcosta@periferica.me','Administrador','Administrador do sistema',''],
  ['Shaddai Muriel','shaddaimuriel@periferica.me','Administrador','Administrador',''],
  ['Venson Lucas','lucasvenson@periferica.me','Administrador','Administrador',''],
  ['Sabrina Andrade','sabrina@periferica.me','Administrador','Sócia',''],
  ['Tiago Dal Molin','tiago@periferica.me','Administrador','Sócio',''],
  ['Israel Rodrigo','israelrodrigo@periferica.me','Projetos','Webdesigner',''],
  ['Julia Freitas','juliafreitas@periferica.me','Consultora','Consultora','C1'],
  ['Caroline Silva','atendimento@periferica.me','Consultora','Consultora','C2'],
  ['Alexandre Fávero','alexandredecarvalho@periferica.me','Copy','Copywriter','C1'],
  ['Manuella Miranda','manuella@periferica.me','Copy','Copywriter','C2'],
  ['Aline Alves','alinealves@periferica.me','Copy','Copywriter','C3'],
  ['Aviene','aviene@periferica.me','Design','Designer','C1'],
  ['Nander Rosalino','nander@periferica.me','Design','Designer','C2'],
  ['Matheus Ovelar','matheusovelar@periferica.me','Design','Designer',''],
  ['Julio Figueiredo','juliofigueiredo@periferica.me','Videomaker','Videomaker',''],
  ['Braian Tomasi','braiantomasi@periferica.me','Tráfego','Gestor de tráfego',''],
  ['Dienifer Betelli','dieniferbetelli@periferica.me','Tráfego','Gestora de tráfego',''],
];

async function hashPassword(password){
  const salt=crypto.randomUUID().replace(/-/g,''),iterations=210000;
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations},key,256);
  return ['pbkdf2',iterations,salt,Array.from(new Uint8Array(bits),v=>v.toString(16).padStart(2,'0')).join('')].join(':');
}

const db=createClient({url:process.env.TURSO_DATABASE_URL||'file:periferica-local.db',authToken:process.env.TURSO_AUTH_TOKEN||undefined});
console.log(`Banco: ${process.env.TURSO_DATABASE_URL?'Turso (ONLINE)':'local (periferica-local.db)'}${DRY?' — SIMULAÇÃO, nada será gravado':''}\n`);
const now=new Date().toISOString();
let novos=0,atualizados=0;
for(const [name,email0,access,role,squad] of EQUIPE){
  const email=email0.toLowerCase();
  const areas=JSON.stringify(AREAS[access]);
  const old=(await db.execute({sql:'SELECT id FROM users WHERE lower(email)=?',args:[email]})).rows[0];
  if(old){
    atualizados++;
    console.log(`↻ ${name.padEnd(18)} ${email.padEnd(36)} ${access}${squad?' · '+squad:''}${RESET?' · senha volta à padrão':''}`);
    if(DRY)continue;
    await db.execute({sql:'UPDATE users SET name=?,access=?,role=?,areas=?,squads=?,active=1 WHERE id=?',args:[name,access,role,areas,squad,old.id]});
    if(RESET)await db.execute({sql:'UPDATE users SET password_hash=?,must_change_password=1 WHERE id=?',args:[await hashPassword(SENHA),old.id]});
  }else{
    novos++;
    console.log(`+ ${name.padEnd(18)} ${email.padEnd(36)} ${access}${squad?' · '+squad:''}`);
    if(DRY)continue;
    await db.execute({sql:'INSERT INTO users (id,name,email,role,access,password_hash,areas,squads,active,created_at,must_change_password) VALUES (?,?,?,?,?,?,?,?,1,?,1)',
      args:[crypto.randomUUID(),name,email,role,access,await hashPassword(SENHA),areas,squad,now]});
  }
}
console.log(`\n${novos} novo(s), ${atualizados} já existia(m).${novos?' Os novos criam a própria senha no primeiro acesso.':''}`);
