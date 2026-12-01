/* Esteira de produção — as etapas da tarefa em colunas, do briefing à aprovação do cliente.
   Usada na Gestão (social media) e no Tráfego (campanha): cada linha de serviço tem a sua esteira.
   PF.Esteira.board(el,{line:'gestao'|'trafego'})   desenha a esteira dentro de el
   PF.Esteira.enviarCliente(tasks,{onDone})         escolhe conteúdos e manda UM link de aprovação ao cliente */
(function(){
  const esc=PF.esc,hoje=()=>new Date().toISOString().slice(0,10);
  const fdt=d=>d?d.split('-').reverse().join('/'):'';
  const PUB={scheduled:['Agendado','blue'],published:['Publicado','green'],failed:['Falhou no envio','solid-red']};
  // Coluna da tarefa na esteira: aprovada com publicação vai para "Publicação".
  const colOf=t=>t.stage==='aprovada'&&t.pub_status&&!['campanha','video_campanha'].includes(t.category)?'publicacao':t.stage;
  const COLS=[
    ['gestao','Briefing','var(--muted)','Gestor define tema, objetivo e direcionamento.'],
    ['copy','Copy','var(--purple)','Texto da arte, legenda ou roteiro.'],
    ['rev_copy','Revisão da copy','var(--yellow)','Aprova a copy ou devolve para o Copy.'],
    ['video','Videomaker','var(--pink)','Captação e edição.'],
    ['design','Design','var(--blue)','Arte ou vídeo final.'],
    ['revisao','Aprovação interna','var(--orange)','Gestor da carteira aprova ou devolve para ajuste.'],
    ['cliente','Aprovação do cliente','#ff8b57','Link enviado; aguardando o cliente.'],
    ['aprovada','Aprovada','var(--green)',''],
    // Etapa final da Gestão: aprovadas que já foram agendadas/publicadas (ou cujo envio falhou).
    ['publicacao','Publicação','#38bdf8','Agendado, publicado ou com falha no envio.'],
  ];
  const LINE={
    gestao:{title:'Gestão',aprovada:'Aprovada · agendar',empty:'Nenhum conteúdo de social media com esses filtros.'},
    trafego:{title:'Tráfego',aprovada:'Aprovada · subir na campanha',empty:'Nenhum criativo de campanha com esses filtros.'},
  };
  if(!document.getElementById('es-css')){const st=document.createElement('style');st.id='es-css';st.textContent=`
    .es-board{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(232px,1fr);gap:10px;overflow-x:auto;padding-bottom:10px;align-items:start}
    .es-col{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:9px;display:flex;flex-direction:column;gap:8px;min-height:160px}
    .es-col .col-head{flex-wrap:wrap}
    .es-col .hint{font-size:11px;color:var(--muted);line-height:1.35;margin:-2px 2px 2px}
    .es-card{background:var(--panel-2);border:1px solid var(--line-2);border-radius:10px;padding:9px;display:flex;flex-direction:column;gap:6px;cursor:pointer;text-align:left;width:100%;color:inherit;font:inherit}
    .es-card:hover{border-color:#3a4554}
    .es-card.sel{border-color:var(--orange);box-shadow:0 0 0 1px var(--orange) inset}
    .es-card b{font-size:13px;line-height:1.3}
    .es-card .thumb{width:100%;height:92px;border-radius:7px;object-fit:cover;background:var(--panel-3);display:grid;place-items:center;color:var(--muted)}
    .es-card .meta{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:11.5px;flex-wrap:wrap}
    .es-card .flag{font-size:11.5px;line-height:1.35;border-radius:6px;padding:4px 6px}
    .es-card .flag.adj{background:rgba(244,63,94,.12);color:#ff8da1}
    .es-card .flag.cli{background:rgba(255,88,11,.12);color:#ff9a66}
    .es-pick{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--soft)}
    .es-send{position:sticky;bottom:0;margin-top:2px}
    .es-more{font-size:12px;color:var(--muted);text-align:center;padding:4px}
    .es-list .es-card{flex-direction:row;align-items:center}
    @media(max-width:700px){.es-board{grid-auto-columns:minmax(220px,86vw)}}`;document.head.appendChild(st);}

  const me=()=>PF.user&&PF.user.id?Promise.resolve(PF.user):new Promise(r=>document.addEventListener('pf:me',e=>r(e.detail),{once:true}));
  const has=(u,a)=>u.admin||(u.areas||[]).includes(a);

  async function board(el,{line='gestao'}={}){
    const L=LINE[line],u=await me();
    const manager=has(u,line==='trafego'?'trafego':'gestao')||has(u,'gestao');
    const reviewer=manager||has(u,'revisao');
    const key='pf-esteira-'+line;
    let f={client:'',squad:'',person:'',tipo:'',mine:!manager,q:''};
    try{f={...f,...JSON.parse(sessionStorage.getItem(key)||'{}')};}catch{}
    let all=[],sel=new Set(),open=new Set(),team=null;
    async function load(){
      // Equipe inteira para o filtro por pessoa (não só quem já tem tarefa).
      if(!team)team=await PF.api('/api/people').then(d=>d.people.map(x=>[x.id,x.name])).catch(()=>[]);
      el.innerHTML='<div class="card empty"><i data-lucide="loader"></i><div>Carregando a esteira…</div></div>';PF.icons();
      try{all=(await PF.api(`/api/tasks?line=${line}&recent=1`)).tasks;}catch(e){PF.toast(e.message,'err');all=[];}
      sel=new Set([...sel].filter(id=>all.some(t=>t.id===id&&t.stage==='revisao')));
      draw();
    }
    const passa=t=>(!f.client||t.client_id===f.client)&&(!f.squad||t.squad===f.squad)
      &&(!f.person||(f.person==='-'?!t.assignee_id:t.assignee_id===f.person||t.responsible_id===f.person))
      &&(!f.tipo||(f.tipo==='video')===String(t.category).startsWith('video'))
      &&(!f.mine||t.assignee_id===u.id||t.responsible_id===u.id)
      &&(!f.q||(t.title+' '+t.client_name).toLowerCase().includes(f.q));
    function card(t){
      const late=t.due_date&&t.due_date<hoje()&&!['cliente','aprovada'].includes(t.stage);
      const vid=String(t.category).startsWith('video');
      const flag=t.stage==='revisao'&&['ajustes','reprovada'].includes(t.client_status)
        ?`<div class="flag cli"><b>${t.client_status==='reprovada'?'Cliente reprovou':'Cliente pediu ajuste'}:</b> ${esc(String(t.client_feedback||'').slice(0,90))}</div>`
        :t.last_adjust&&['copy','video','design'].includes(t.stage)?`<div class="flag adj"><b>Ajuste:</b> ${esc(t.last_adjust.slice(0,90))}</div>`:'';
      const dias=t.stage==='cliente'?Math.floor((Date.now()-t.updated_at)/86400000):0;
      const pick=t.stage==='revisao'&&reviewer;
      return `<div class="es-card ${sel.has(t.id)?'sel':''}" data-open="${t.id}" role="button" tabindex="0">
        ${t.last_url&&['revisao','cliente','aprovada'].includes(t.stage)?(t.last_kind==='video'?'<div class="thumb"><i data-lucide="film"></i></div>':`<img class="thumb" src="${esc(t.last_url)}" alt="" loading="lazy">`):''}
        <b>${esc(t.title)}</b>
        <div class="meta">${PF.chip(t.client_name||'')}<span>${esc(t.client_name)}</span>${t.squad?`<span>· ${esc(t.squad)}</span>`:''}</div>
        <div class="meta">${vid?'<i data-lucide="clapperboard" style="width:13px"></i>':'<i data-lucide="image" style="width:13px"></i>'}<span>${t.posts>1?`${t.posts} posts${t.posts_ok?` · ${t.posts_ok} aprov.`:''}`:esc(PF.taskMeta.FMT[t.format]||t.format)}</span>
          ${t.due_date&&t.stage!=='aprovada'?`<span style="color:${late?'var(--pink)':'inherit'}"><i data-lucide="calendar" style="width:12px;vertical-align:-2px"></i> ${fdt(t.due_date)}</span>`:''}
          ${t.stage==='cliente'?`<span>${dias?`há ${dias} dia(s)`:'enviado hoje'}</span>`:''}
          <span style="margin-left:auto">${t.assignee_name?PF.avatar(t.assignee_name):''}</span></div>
        ${flag}
        ${t.pub_status?`<div class="meta">${PF.badge(...(PUB[t.pub_status]||[t.pub_status,'gray']))}${t.pub_due?`<span>${new Date(t.pub_due).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</span>`:''}</div>`:''}
        ${pick?`<label class="es-pick" data-stop><input type="checkbox" class="chk" data-pick="${t.id}" ${sel.has(t.id)?'checked':''}>Enviar ao cliente</label>`:''}
      </div>`;
    }
    function draw(){
      const list=all.filter(passa);
      const clients=[...new Map(all.map(t=>[t.client_id,t.client_name])).entries()].sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
      const people=[...new Map([...(team||[]),...all.filter(t=>t.assignee_id).map(t=>[t.assignee_id,t.assignee_name])]).entries()].sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
      const showVideo=f.tipo!=='post'&&(f.tipo==='video'||list.some(t=>String(t.category).startsWith('video')));
      const cols=COLS.filter(c=>(c[0]!=='video'||showVideo)&&(c[0]!=='publicacao'||line==='gestao'));
      const late=list.filter(t=>t.due_date&&t.due_date<hoje()&&!['cliente','aprovada'].includes(t.stage)).length;
      const mineN=all.filter(t=>t.assignee_id===u.id&&!['cliente','aprovada'].includes(t.stage)).length;
      const selClients=new Set(all.filter(t=>sel.has(t.id)).map(t=>t.client_id));
      el.innerHTML=`
      <section class="grid g4 mb">
        ${PF.kpi({icon:'list-todo',color:'orange',value:String(list.filter(t=>!['cliente','aprovada'].includes(t.stage)).length),label:'Em produção'})}
        ${PF.kpi({icon:'user-round-check',color:'blue',value:String(mineN),label:'Comigo agora'})}
        ${PF.kpi({icon:'alarm-clock',color:'pink',value:String(late),label:'Atrasadas'})}
        ${PF.kpi({icon:'hourglass',color:'yellow',value:String(list.filter(t=>t.stage==='cliente').length),label:'Com o cliente'})}
      </section>
      <div class="card mb"><div class="filters" style="margin:0">
        <input class="input" id="esQ" placeholder="Buscar conteúdo" value="${esc(f.q)}" style="max-width:200px">
        <span style="display:block;flex:none;width:190px">${PF.select('esC','Cliente',[['','Cliente: todos'],...clients])}</span>
        ${PF.select('esS','Carteira',[['','Carteira: todas'],['C1','C1'],['C2','C2'],['C3','C3'],['C4','C4']])}
        <span style="display:block;flex:none;width:210px" title="Tarefas em que a pessoa é quem está executando agora ou a responsável">${PF.select('esP','Pessoa',[['','Pessoa: todas'],['-','Sem responsável'],...people])}</span>
        <div class="toggle">${[['','Tudo'],['post','Posts'],['video','Vídeos']].map(([k,l])=>`<button data-tipo="${k}" class="${f.tipo===k?'on':''}">${l}</button>`).join('')}</div>
        <label class="row small"><input type="checkbox" class="chk" id="esM" ${f.mine?'checked':''}>Só as minhas</label>
        <a class="link small" href="#" id="esClr">Limpar</a>
        <span style="margin-left:auto" class="row">${manager?`<button class="btn btn-primary btn-sm" id="esNew"><i data-lucide="plus"></i>Nova tarefa</button>`:''}</span>
      </div></div>
      ${list.length?`<div class="es-board">${cols.map(([k,l,c,hint])=>{
        const it=list.filter(t=>colOf(t)===k),max=open.has(k)?999:['aprovada','publicacao'].includes(k)?8:40;
        const nSel=k==='revisao'?[...sel].length:0;
        return `<div class="es-col"><div class="col-head" style="--c:${c}">${k==='aprovada'?L.aprovada:l}<span class="n">${it.length}</span>
            </div>
          ${hint?`<div class="hint">${hint}</div>`:''}
          ${k==='revisao'&&reviewer&&nSel?`<button class="btn btn-primary btn-sm es-send" id="esSend" ${selClients.size>1?'disabled title="Escolha conteúdos de um cliente só"':''}><i data-lucide="send"></i>Enviar ${nSel} ao cliente</button>${selClients.size>1?'<div class="hint" style="color:var(--pink)">Um link é para um cliente só.</div>':''}`:''}
          ${it.slice(0,max).map(card).join('')||'<div class="es-more">—</div>'}
          ${it.length>max?`<button class="link tiny es-more" data-more="${k}">Ver mais ${it.length-max}</button>`:''}
        </div>`;}).join('')}</div>`
      :`<div class="card empty"><i data-lucide="inbox"></i><div>${L.empty}${f.mine?'<br><span class="tiny">O filtro "Só as minhas" está ligado.</span>':''}</div></div>`}`;
      PF.icons();
      const save=()=>{try{sessionStorage.setItem(key,JSON.stringify({...f,q:''}));}catch{}draw();};
      const bind=(i,k)=>{const s=el.querySelector('#'+i);s.value=f[k];s.onchange=()=>{f[k]=s.value;save();};};
      bind('esC','client');bind('esS','squad');bind('esP','person');
      const q=el.querySelector('#esQ');q.oninput=()=>{f.q=q.value.toLowerCase();clearTimeout(q._t);q._t=setTimeout(()=>{draw();const n=el.querySelector('#esQ');n.focus();n.setSelectionRange(n.value.length,n.value.length);},250);};
      el.querySelector('#esM').onchange=e=>{f.mine=e.target.checked;save();};
      el.querySelectorAll('[data-tipo]').forEach(b=>b.onclick=()=>{f.tipo=b.dataset.tipo;save();});
      el.querySelector('#esClr').onclick=e=>{e.preventDefault();f={client:'',squad:'',person:'',tipo:'',mine:false,q:''};save();};
      el.querySelectorAll('[data-more]').forEach(b=>b.onclick=()=>{open.add(b.dataset.more);draw();});
      el.querySelectorAll('[data-stop]').forEach(x=>x.onclick=e=>e.stopPropagation());
      el.querySelectorAll('[data-pick]').forEach(x=>x.onchange=()=>{x.checked?sel.add(x.dataset.pick):sel.delete(x.dataset.pick);draw();});
      el.querySelectorAll('[data-open]').forEach(c=>{const go=()=>PF.Tarefa.open(c.dataset.open,{onChange:load});c.onclick=go;c.onkeydown=e=>{if(e.key==='Enter')go();};});
      const send=el.querySelector('#esSend');if(send)send.onclick=()=>enviarCliente(all.filter(t=>sel.has(t.id)),{onDone:()=>{sel.clear();load();}});
      const nb=el.querySelector('#esNew');if(nb)nb.onclick=()=>novaTarefa(line,f.client,load);
    }
    load();
    // Abrir uma tarefa direto pelo link (?tarefa=ID), por exemplo a partir dos avisos.
    const direct=new URLSearchParams(location.search).get('tarefa');if(direct)PF.Tarefa.open(direct,{onChange:load});
    return {reload:load};
  }

  // Nova tarefa avulsa: escolhe o cliente e abre o formulário já na linha certa.
  async function novaTarefa(line,clientId,onDone){
    let clients=[];try{clients=(await PF.api('/api/clients')).clients.filter(c=>c.status!=='inativo');}catch(e){return PF.toast(e.message,'err');}
    const pick=async id=>PF.Tarefa.nova({client_id:id,line,onDone});
    if(clientId)return pick(clientId);
    const m=PF.modal(`<div class="modal-head"><h3>Nova tarefa · ${LINE[line].title}</h3><button class="icon-btn" data-close><i data-lucide="x"></i></button></div>
      <form class="stack" id="f"><label class="field"><span>Cliente</span><select class="select-in" name="c" required><option value="">— escolha —</option>${clients.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
      <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary">Continuar</button></div></form>`);
    m.el.querySelector('#f').onsubmit=e=>{e.preventDefault();const id=e.target.elements.c.value;if(!id)return;m.close();pick(id);};
  }

  // Envia os conteúdos escolhidos para o cliente num link só (WhatsApp, email ou link copiado).
  function enviarCliente(tasks,{onDone}={}){
    if(!tasks.length)return PF.toast('Escolha ao menos um conteúdo.','err');
    if(new Set(tasks.map(t=>t.client_id)).size>1)return PF.toast('Um link é para um cliente só.','err');
    const semArte=tasks.filter(t=>!t.last_url);
    if(semArte.length)return PF.toast(`"${semArte[0].title}" ainda não tem arte ou vídeo anexado.`,'err');
    const c=tasks[0];
    const msg=tasks.length>1?`Olá! Seguem ${tasks.length} conteúdos para sua aprovação. É só abrir o link e, em cada um, aprovar, pedir ajuste ou reprovar.`
      :'Olá! Segue o conteúdo para sua aprovação. É só abrir o link e aprovar, pedir ajuste ou reprovar.';
    const m=PF.modal(`<div class="modal-head"><div><h3>Enviar para aprovação do cliente</h3><p class="muted small">${esc(c.client_name)} recebe um link com ${tasks.length} conteúdo(s). Ele vê só a peça, o texto da arte e a legenda.</p></div><button class="icon-btn" data-close><i data-lucide="x"></i></button></div>
      <div class="row wrap" style="gap:8px;margin-bottom:12px">${tasks.map(t=>`<div style="width:96px">${t.last_kind==='video'?'<div style="height:96px;border-radius:8px;background:var(--panel-3);display:grid;place-items:center"><i data-lucide="film"></i></div>':`<img src="${esc(t.last_url)}" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:8px">`}<div class="tiny" style="margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(t.title)}">${esc(t.title)}</div></div>`).join('')}</div>
      <label class="field"><span>Mensagem para o cliente</span><textarea class="input" id="msg" style="min-height:80px">${esc(msg)}</textarea></label>
      <label class="field"><span>Email do cliente (só para envio por email)</span><input class="input" id="em" placeholder="cliente@empresa.com.br"></label>
      <div class="modal-foot"><button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-ghost" data-via="link"><i data-lucide="link"></i>Copiar link</button><button class="btn btn-ghost" data-via="email"><i data-lucide="mail"></i>Enviar por email</button><button class="btn btn-primary" data-via="whatsapp"><i data-lucide="message-circle"></i>Enviar pelo WhatsApp</button></div>`,{wide:true});
    PF.icons();
    m.el.querySelectorAll('[data-via]').forEach(x=>x.onclick=async()=>{
      const via=x.dataset.via,message=m.el.querySelector('#msg').value;
      // Abre a janela antes da chamada: o navegador bloqueia pop-up aberto depois de esperar a resposta.
      const win=via==='whatsapp'?window.open('about:blank','_blank'):null;
      m.el.querySelectorAll('[data-via]').forEach(b=>b.disabled=true);
      try{
        // Itens marcados com post:true são POSTS (escolhidos dentro da tarefa); os outros são tarefas inteiras (todos os posts com arte).
        const ids=tasks.some(t=>t.post)?{post_ids:tasks.map(t=>t.id)}:{task_ids:tasks.map(t=>t.id)};
        const r=await PF.api('/api/tasks/lote',{method:'POST',body:{...ids,via,message,to:m.el.querySelector('#em').value}});
        if(win){const fone=(r.phone||'').replace(/\D/g,'');win.location.href=`https://wa.me/${fone?(fone.length<=11?'55'+fone:fone):''}?text=${encodeURIComponent(message+'\n\n'+r.url)}`;}
        m.close();
        if(via==='link'){try{await navigator.clipboard.writeText(r.url);}catch{}await PF.prompt('Link de aprovação (já copiado):',{title:'Link para o cliente',value:r.url,readonly:true,ok:'Fechar',cancel:''});}
        PF.toast(via==='email'?'Enviado por email.':`${r.count} conteúdo(s) enviado(s) para o cliente.`,'ok');
        onDone&&onDone();
      }catch(e){if(win)win.close();PF.toast(e.message,'err');m.el.querySelectorAll('[data-via]').forEach(b=>b.disabled=false);}
    });
  }

  PF.Esteira={board,enviarCliente};
})();
