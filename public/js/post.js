/* Tela do POST (o "formulário" do eKyte), aberta por cima da tarefa.
   PF.Post.open(postId,{onChange})   Briefing · Criação · Histórico à esquerda; Preview e Comentários à direita;
                                     Enviar (aprovação do cliente) e Publicar (canal a canal).
   PF.Post.fmtBox(format)            quadradinho do formato (FEED 4:5, STORY 9:16...) usado na lista de posts. */
(function(){
  const esc=PF.esc;
  const FORMATS={feed:'Feed',carrossel_feed:'Carrossel feed',stories:'Story',carrossel_story:'Carrossel story',reels:'Reels',banner:'Banner',arte_grafica:'Arte gráfica',banner_site:'Banner de site'};
  const BOX={feed:['FEED','4:5'],carrossel_feed:['CARROSSEL','4:5'],stories:['STORY','9:16'],carrossel_story:['CARR. STORY','9:16'],reels:['REELS','9:16'],banner:['BANNER',''],arte_grafica:['ARTE',''],banner_site:['SITE','16:6']};
  const NO_CAPTION=['stories','carrossel_story','banner','arte_grafica','banner_site'];
  const NETS={facebook:['Facebook','#1877f2','facebook'],instagram:['Instagram','#e1306c','instagram'],linkedin:['LinkedIn','#0a66c2','linkedin'],google:['Google Meu Negócio','#f9ab00','map-pin'],site:['Site','#8b5cf6','globe']};
  const APR={'':['Não enviado','gray'],aguardando:['Aguardando o cliente','yellow'],aprovado:['Aprovado','green'],ajustes:['Ajustes pedidos','orange'],reprovado:['Rejeitado (revisar)','solid-red'],cancelado:['Cancelado','gray']};
  const PUBST={queued:['Agendado','blue'],processing:['Publicando…','yellow'],publishing:['Publicando…','yellow'],published:['Publicado','green'],failed:['Falhou','solid-red'],unconfirmed:['Não confirmado','yellow'],cancelled:['Cancelado','gray']};
  const TAGS=['Agendado','Aguardando aprovação do cliente','Aguardando aprovação de orçamento','Acompanhamento – gestor de tráfego','Aguardando escopo','Urgente'];
  const ACT={versao:'Anexou arte',post_criado:'Criou o post',post_aprovado:'Aprovado',cliente_ajustes:'Pediu ajustes',cliente_reprovou:'Rejeitado',post_cancelado:'Cancelado',post_reaberto:'Voltou para "não enviado"',post_publicado:'Publicação'};
  const ART_MAX=80,DIR_MAX=1000,CAP_MAX=2200;
  const fdh=ms=>new Date(ms).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const fmtBox=(f,cls='')=>{const b=BOX[f]||['POST',''];return `<span class="pe-fmt ${cls}"><b>${b[0]}</b>${b[1]?`<i>${b[1]}</i>`:''}</span>`;};
  const netDot=(n,sz=26)=>{const x=NETS[n]||[n,'#555','circle'];return `<span class="pe-dot" style="--c:${x[1]};width:${sz}px;height:${sz}px" title="${esc(x[0])}"><i data-lucide="${x[2]}"></i></span>`;};

  if(!document.getElementById('pe-css')){const st=document.createElement('style');st.id='pe-css';st.textContent=`
    .pe-ov{position:fixed;inset:0;z-index:85;background:rgba(0,0,0,.55);display:flex}
    .pe-ov~.overlay{z-index:95}
    .pe{flex:1;display:flex;flex-direction:column;background:var(--bg,#0f0f12);min-width:0}
    .pe-top{display:flex;align-items:center;gap:10px;padding:8px 14px;border-bottom:1px solid var(--line);background:var(--panel-2);flex-wrap:wrap}
    .pe-top .sp{flex:1}
    .pe-nav{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--muted)}
    .pe-nav button{width:24px;height:24px;border-radius:50%;border:1px solid var(--line-2);display:grid;place-items:center;color:var(--soft)}
    .pe-nav button:disabled{opacity:.35}
    .pe-stat{display:flex;align-items:center;gap:7px;font-size:12.5px;padding:0 8px;border-left:1px solid var(--line)}
    .pe-stat small{display:block;font-size:10.5px;color:var(--muted);line-height:1.1}
    .pe-stat input{background:none;border:0;color:inherit;font:inherit;font-size:12.5px;padding:0;color-scheme:dark}
    .pe-body{flex:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);min-height:0}
    .pe-left{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line)}
    .pe-head{display:flex;gap:12px;align-items:flex-start;padding:14px 18px 6px}
    .pe-head .pe-title{background:none;border:0;border-bottom:1px dashed transparent;color:#fff;font:inherit;font-size:15px;font-weight:700;width:100%;padding:2px 0}
    .pe-head .pe-title:hover:not(:disabled),.pe-head .pe-title:focus{border-bottom-color:var(--line-2);outline:0}
    .pe-fmt{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;width:46px;height:56px;border:1px solid var(--line-2);border-radius:7px;background:var(--panel);flex:none;line-height:1.1;gap:3px;color:var(--soft)}
    .pe-fmt b{font-size:8.5px;letter-spacing:.04em;text-align:center}.pe-fmt i{font-style:normal;font-size:11px;font-weight:700;color:#fff}
    button.pe-fmt:not(:disabled):hover{border-color:var(--orange)}
    .pe-fmt.sm{width:40px;height:48px}
    .pe-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px}
    .pe-tag{font-size:11px;border-radius:99px;padding:2px 9px;background:var(--orange-soft);color:#fff;display:inline-flex;gap:4px;align-items:center}
    .pe-tag button{color:inherit;opacity:.7}
    .pe-tag.add{background:none;border:1px dashed var(--line-2);color:var(--muted)}
    .pe-left .tabs{margin:6px 18px 0}
    .pe-pane{flex:1;overflow:auto;padding:14px 18px 18px}
    .pe-box{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:12px}
    .pe-box>b{display:block;font-size:13px;margin-bottom:2px}.pe-box>small{display:block;color:var(--muted);font-size:11.5px;margin-bottom:8px}
    .pe-nets{display:flex;flex-wrap:wrap;gap:14px;align-items:center}
    .pe-nets label{display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer}
    .pe-dot{display:inline-grid;place-items:center;border-radius:50%;background:var(--c);color:#fff;flex:none}
    .pe-dot .lucide{width:58%;height:58%}
    .pe-count{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:5px}
    .pe-bar{height:3px;border-radius:3px;background:var(--line);margin-top:6px;overflow:hidden}.pe-bar span{display:block;height:100%;background:var(--green)}
    .pe-bar.over span{background:var(--pink)}
    .pe-foot{border-top:1px solid var(--line);padding:10px 18px;display:flex;flex-direction:column;gap:8px;background:var(--panel-2)}
    .pe-foot .lnk{align-self:center;font-size:12.5px;color:var(--soft)}
    .pe-right{display:flex;flex-direction:column;min-height:0;position:relative;background:var(--panel)}
    .pe-right .tabs{margin:10px 18px 0;align-self:center}
    .pe-rpane{flex:1;overflow:auto;padding:14px 70px 90px 18px;display:flex;flex-direction:column;align-items:center;gap:12px}
    .pe-rpane>*{flex-shrink:0}
    .pe-pv-nets{display:flex;gap:8px}.pe-pv-nets button{border-radius:50%;padding:2px;border:2px solid transparent}.pe-pv-nets button.on{border-color:#fff}
    .pe-right .pv-phone{max-width:340px}.pe-right .pv-tall{max-width:300px}
    .pe-desc{width:100%;max-width:340px;background:var(--panel-2);border:1px solid var(--line);border-radius:12px;padding:12px;font-size:13px;white-space:pre-wrap;line-height:1.5}
    .pe-fab{position:absolute;right:16px;top:90px;display:flex;flex-direction:column;gap:12px;align-items:flex-end}
    .pe-fab button{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--soft)}
    .pe-fab button span.c{width:44px;height:44px;border-radius:50%;background:var(--panel-3,#2a2a30);border:1px solid var(--line-2);display:grid;place-items:center;color:#fff;position:relative}
    .pe-fab button:hover span.c{border-color:var(--orange)}
    .pe-fab .n{position:absolute;top:-4px;right:-4px;background:var(--orange);border-radius:99px;font-size:10px;min-width:17px;height:17px;display:grid;place-items:center;padding:0 4px}
    .pe-publish{position:absolute;right:16px;bottom:16px}
    .pe-media{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}
    .pe-media .th{width:120px;border-radius:9px;overflow:hidden;background:#000;border:1px solid var(--line-2)}
    .pe-media .th img,.pe-media .th video{width:100%;display:block;max-height:150px;object-fit:cover}
    .pe-pop{position:absolute;z-index:5;background:var(--panel-2);border:1px solid var(--line-2);border-radius:10px;box-shadow:0 20px 50px #000a;padding:6px;min-width:220px}
    .pe-pop button{display:flex;gap:9px;align-items:center;width:100%;text-align:left;padding:8px 10px;border-radius:7px;font-size:13px;color:var(--soft)}
    .pe-pop button:hover{background:var(--panel);color:#fff}.pe-pop hr{border:0;border-top:1px solid var(--line);margin:4px 0}
    .pe-pop .lucide{width:15px;height:15px}
    .pe-ch{display:grid;grid-template-columns:24px minmax(0,1.4fr) 90px minmax(0,1.3fr) 100px;gap:10px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px;background:var(--panel)}
    .pe-ch .nm{display:flex;align-items:center;gap:8px;font-size:13px;min-width:0}
    .pe-ch .cn{font-size:11px;text-align:right}.pe-ch .cn.ok{color:var(--green)}.pe-ch .cn.no{color:var(--pink)}.pe-ch .cn.man{color:var(--muted)}
    .pe-ch select,.pe-ch input{font-size:12px}
    @media(max-width:980px){.pe-body{grid-template-columns:1fr}.pe-right{display:none}.pe-body.show-right .pe-left{display:none}.pe-body.show-right .pe-right{display:flex}.pe-only-small{display:inline-flex!important}}
    .pe-only-small{display:none!important}
    @media(max-width:700px){.pe-ch{grid-template-columns:24px 1fr;}.pe-ch>*:nth-child(n+3){grid-column:2}}
  `;document.head.appendChild(st);}

  const loadScript=src=>new Promise(ok=>{if(document.querySelector(`script[src="${src}"]`)&&(src!=='js/previa.js'||window.PFPrevia)&&(src!=='js/esteira.js'||PF.Esteira))return ok();const sc=document.createElement('script');sc.src=src;sc.onload=ok;sc.onerror=ok;document.head.appendChild(sc);});

  // "Alterações não foram salvas" — Ficar / Sair sem salvar.
  function askLeave(){return new Promise(res=>{
    const o=document.createElement('div');o.className='overlay';o.style.zIndex='1001';
    o.innerHTML=`<div class="modal" style="width:min(420px,100%);text-align:center"><h3 style="color:var(--orange)">Alterações não foram salvas</h3>
      <p class="muted small" style="margin:8px 0 18px">Suas últimas alterações não foram salvas.<br>Deseja ficar e continuar editando ou sair sem salvar?</p>
      <button class="btn btn-primary" data-k="1" style="width:100%;justify-content:center">Ficar</button>
      <button class="link small" data-k="0" style="margin-top:12px">Sair sem salvar</button></div>`;
    document.body.appendChild(o);
    o.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{o.remove();res(b.dataset.k==='0');});
  });}

  function mediaSize(v){return new Promise(ok=>{
    if(v.kind==='video'){const el=document.createElement('video');el.preload='metadata';el.onloadedmetadata=()=>ok({width:el.videoWidth,height:el.videoHeight});el.onerror=()=>ok({});el.src=v.url;}
    else{const im=new Image();im.onload=()=>ok({width:im.naturalWidth,height:im.naturalHeight});im.onerror=()=>ok({});im.src=v.url;}
    setTimeout(()=>ok({}),6000);});}

  async function open(postId,{onChange}={}){
    await loadScript('js/previa.js');
    let D,F,dirty=false,tab=sessionStorage.getItem('pf-pe-tab')||'criacao',right='preview',net='',people=[];
    try{people=(await PF.api('/api/people')).people;}catch{}
    const ov=document.createElement('div');ov.className='pe-ov';ov.innerHTML='<div class="pe"><div class="empty" style="margin:auto"><i data-lucide="loader"></i><div>Abrindo o post…</div></div></div>';
    document.body.appendChild(ov);PF.icons();
    const close=async()=>{if(dirty&&!await askLeave())return;document.removeEventListener('keydown',onKey);ov.remove();};
    const onKey=e=>{if(e.key==='Escape'&&!document.querySelector('.overlay')&&!ov.querySelector('.pe-pop'))close();};
    document.addEventListener('keydown',onKey);
    const changed=()=>{onChange&&onChange();};

    async function load(id=postId){
      try{D=await PF.api('/api/tasks/posts?id='+encodeURIComponent(id));}catch(e){ov.firstElementChild.innerHTML=`<div class="empty" style="margin:auto"><i data-lucide="search-x"></i><div>${esc(e.message)}</div><button class="btn btn-ghost" id="peX" style="margin-top:12px">Voltar</button></div>`;PF.icons();ov.querySelector('#peX').onclick=()=>{ov.remove();};return;}
      postId=id;const p=D.post;
      F={title:p.title,format:p.format,channels:[...p.channels],paid:!!p.paid,hide_sponsored:!!p.hide_sponsored,direction:p.direction,caption:p.caption,art_text:p.art_text,headline:p.headline,publish_at:p.publish_at,tags:[...p.tags]};
      dirty=false;if(!net||(!F.channels.includes(net)&&['facebook','instagram','linkedin'].some(n=>F.channels.includes(n))))net='';
      draw();
    }
    const C=()=>D.can;
    const mark=()=>{dirty=true;const b=ov.querySelector('#peSave');if(b)b.classList.add('pulse');};
    const v0=()=>D.versions[0];
    const pubSummary=()=>{
      const t=D.publications.flatMap(x=>x.targets).filter(g=>g.status!=='cancelled');
      const man=Object.keys(D.post.pub_manual||{});
      if(t.some(g=>['failed','unconfirmed'].includes(g.status)))return ['Falhou','solid-red'];
      if(t.some(g=>['queued','processing','publishing'].includes(g.status)))return ['Agendado','blue'];
      if(t.some(g=>g.status==='published')||man.length)return ['Publicado','green'];
      return ['Não publicado','gray'];
    };

    function draw(){
      const p=D.post,c=C(),sib=D.siblings,i=sib.findIndex(x=>x.id===p.id);
      ov.innerHTML=`<div class="pe">
        <header class="pe-top">
          <button class="btn btn-ghost btn-sm" id="peBack"><i data-lucide="chevron-left"></i>Voltar para a tarefa</button>
          ${c.manage?'<button class="icon-btn" id="peNew" title="Novo post nesta tarefa"><i data-lucide="plus"></i></button>':''}
          <span class="muted small" style="max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(p.task_title)}">${esc(p.client_name)} · ${esc(p.task_title)}</span>
          <span class="sp"></span>
          <div class="pe-nav"><button id="pePrev" ${i<=0?'disabled':''} aria-label="Post anterior"><i data-lucide="chevron-left" style="width:14px"></i></button>${i+1}/${sib.length}<button id="peNext" ${i>=sib.length-1?'disabled':''} aria-label="Próximo post"><i data-lucide="chevron-right" style="width:14px"></i></button></div>
          <span class="sp"></span>
          <div class="pe-stat"><i data-lucide="calendar-days" style="width:18px;color:var(--orange)"></i><div><small>Veiculação</small><input type="datetime-local" id="peWhen" value="${esc(F.publish_at.length===10?F.publish_at+'T10:00':F.publish_at)}" ${c.briefing?'':'disabled'}></div></div>
          <div class="pe-stat"><div><small>Aprovação</small>${PF.badge(...APR[p.approval]||APR[''])}</div>${c.mark?'<button class="icon-btn" id="peApr" title="Mudar a aprovação"><i data-lucide="chevron-down"></i></button>':''}</div>
          <div class="pe-stat"><div><small>Publicação</small>${PF.badge(...pubSummary())}</div></div>
          <button class="icon-btn" id="peMenu" title="Mais ações"><i data-lucide="more-horizontal"></i></button>
          <button class="icon-btn" id="peClose" title="Fechar"><i data-lucide="x"></i></button>
        </header>
        <div class="pe-body" id="peBody">
          <section class="pe-left">
            <div class="pe-head">
              <button class="pe-fmt" id="peFmt" ${c.briefing?'':'disabled'} title="${c.briefing?'Trocar o formato':esc(FORMATS[F.format])}">${fmtBox(F.format).replace(/^<span class="pe-fmt ">|<\/span>$/g,'')}</button>
              <div style="flex:1;min-width:0"><span class="muted tiny">Post · ${esc(FORMATS[F.format]||F.format)}</span>
                <input class="pe-title" id="peTitle" value="${esc(F.title)}" ${c.briefing?'':'disabled'} maxlength="160">
                <div class="pe-tags">${F.tags.map((t,k)=>`<span class="pe-tag">${esc(t)}${c.briefing?`<button data-rmtag="${k}" aria-label="Tirar a tag">×</button>`:''}</span>`).join('')}${c.briefing?`<button class="pe-tag add" id="peTag">${F.tags.length?'+ tag':'Sem tag'}</button>`:F.tags.length?'':'<span class="muted tiny">Sem tag</span>'}</div></div>
              <button class="btn btn-ghost btn-sm pe-only-small" id="peShowPv"><i data-lucide="eye"></i>Preview</button>
            </div>
            <div class="tabs">${[['briefing','Briefing'],['criacao','Criação'],['historico','Histórico']].map(([k,l])=>`<button data-tab="${k}" class="${tab===k?'on':''}">${l}</button>`).join('')}</div>
            <div class="pe-pane" id="pePane"></div>
            <div class="pe-foot">
              ${tab==='briefing'?'<button class="lnk" data-go="criacao">Ir para Criação ›</button>':tab==='criacao'?'<button class="lnk" data-go="briefing">‹ Voltar para Briefing</button>':''}
              ${c.briefing||c.creation?`<button class="btn btn-primary" id="peSave" style="justify-content:center"><i data-lucide="save"></i>Salvar</button>`:'<span class="muted small" style="text-align:center">Você só acompanha este post nesta etapa.</span>'}
            </div>
          </section>
          <section class="pe-right">
            <div class="tabs">${[['preview','Preview'],['comentarios',`Comentários (${D.comments.length})`]].map(([k,l])=>`<button data-right="${k}" class="${right===k?'on':''}">${l}</button>`).join('')}<button class="pe-only-small" id="peHidePv">Editar</button></div>
            <div class="pe-rpane" id="peR"></div>
            <div class="pe-fab">
              <button id="peCom"><span>Comentar</span><span class="c"><i data-lucide="message-square-plus"></i>${D.comments.length?`<span class="n">${D.comments.length}</span>`:''}</span></button>
              <button id="peSend"><span>Enviar</span><span class="c"><i data-lucide="forward"></i></span></button>
            </div>
            <button class="btn ${c.publish?'btn-primary':'btn-ghost'} pe-publish" id="pePub"><i data-lucide="calendar-check"></i>Publicar</button>
          </section>
        </div></div>`;
      ({briefing,criacao,historico})[tab](ov.querySelector('#pePane'));
      drawRight();
      PF.icons();bindTop();
    }

    // ---------- topo ----------
    function bindTop(){
      const on=(id,fn)=>{const e=ov.querySelector('#'+id);if(e)e.onclick=fn;};
      on('peBack',close);on('peClose',close);
      on('pePrev',()=>go(-1));on('peNext',()=>go(1));
      on('peNew',async()=>{if(dirty&&!await askLeave())return;try{const r=await PF.api('/api/tasks/posts',{method:'POST',body:{task_id:D.post.task_id}});changed();tab='briefing';await load(r.id);PF.toast('Post criado.','ok');}catch(e){PF.toast(e.message,'err');}});
      const when=ov.querySelector('#peWhen');if(when)when.oninput=()=>{F.publish_at=when.value;mark();};
      const ti=ov.querySelector('#peTitle');if(ti)ti.oninput=()=>{F.title=ti.value;mark();};
      on('peFmt',e=>pop(e.currentTarget,Object.entries(FORMATS).map(([k,l])=>[l,()=>{F.format=k;mark();draw();},k===F.format?'check':'square'])));
      on('peTag',e=>tagPop(e.currentTarget));
      ov.querySelectorAll('[data-rmtag]').forEach(b=>b.onclick=()=>{F.tags.splice(+b.dataset.rmtag,1);mark();draw();});
      on('peApr',e=>pop(e.currentTarget,aprOptions()));
      on('peMenu',e=>pop(e.currentTarget,[
        ...(C().manage?[['Duplicar post',duplicar,'copy']]:[]),
        ['Enviar para aprovação',enviar,'forward'],['Publicar',publicar,'calendar-check'],
        ...(C().mark?[null,...aprOptions()]:[]),
        ...(C().manage&&D.post.approval!=='aprovado'?[null,['Excluir post',excluir,'trash-2']]:[])]));
      ov.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;sessionStorage.setItem('pf-pe-tab',tab);draw();});
      ov.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{tab=b.dataset.go;sessionStorage.setItem('pf-pe-tab',tab);draw();});
      ov.querySelectorAll('[data-right]').forEach(b=>b.onclick=()=>{right=b.dataset.right;draw();});
      on('peSave',save);on('peCom',()=>{right='comentarios';draw();setTimeout(()=>ov.querySelector('#peCmt')?.focus(),30);});
      on('peSend',enviar);on('pePub',publicar);
      on('peShowPv',()=>ov.querySelector('#peBody').classList.add('show-right'));
      on('peHidePv',()=>ov.querySelector('#peBody').classList.remove('show-right'));
    }
    async function go(n){const sib=D.siblings,i=sib.findIndex(x=>x.id===D.post.id),to=sib[i+n];if(!to)return;if(dirty&&!await askLeave())return;load(to.id);}
    function aprOptions(){
      const a=D.post.approval;
      return [a!=='aprovado'&&['Marcar como aprovado',()=>decide('aprovar'),'circle-check'],
        a!=='ajustes'&&['Pedir ajustes',()=>decide('ajustes'),'message-square-warning'],
        a!=='reprovado'&&['Marcar como rejeitado',()=>decide('reprovar'),'circle-x'],
        a!=='cancelado'&&['Marcar como cancelado',()=>decide('cancelar'),'ban'],
        a&&['Voltar para "não enviado"',()=>decide('reabrir'),'rotate-ccw']].filter(Boolean);
    }
    // Menu flutuante simples ao lado do botão.
    function pop(anchor,items){
      ov.querySelectorAll('.pe-pop').forEach(x=>x.remove());
      const r=anchor.getBoundingClientRect(),el=document.createElement('div');el.className='pe-pop';
      el.innerHTML=items.map((it,k)=>it?`<button data-k="${k}"><i data-lucide="${it[2]||'dot'}"></i>${esc(it[0])}</button>`:'<hr>').join('');
      ov.appendChild(el);PF.icons();
      const w=el.offsetWidth,h=el.offsetHeight;
      el.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left))+'px';el.style.top=(r.bottom+h+8>innerHeight?Math.max(8,r.top-h-4):r.bottom+4)+'px';el.style.position='fixed';
      el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{el.remove();items[+b.dataset.k][1]();});
      setTimeout(()=>{const off=e=>{if(!el.contains(e.target)){el.remove();document.removeEventListener('mousedown',off);}};document.addEventListener('mousedown',off);},0);
      return el;
    }
    function tagPop(anchor){
      const el=pop(anchor,TAGS.filter(t=>!F.tags.includes(t)).map(t=>[t,()=>{F.tags.push(t);mark();draw();},'tag']));
      const box=document.createElement('div');box.style.cssText='display:flex;gap:6px;padding:6px';
      box.innerHTML='<input class="input" placeholder="Criar nova tag" maxlength="40" style="font-size:12px;padding:6px 8px"><button class="btn btn-ghost btn-sm" style="width:auto">Criar</button>';
      el.appendChild(box);const inp=box.querySelector('input');inp.focus();
      const add=()=>{const v=inp.value.trim();if(!v)return;el.remove();if(!F.tags.includes(v))F.tags.push(v);mark();draw();};
      box.querySelector('button').onclick=add;inp.onkeydown=e=>{if(e.key==='Enter')add();};
    }

    // ---------- Briefing ----------
    const counter=(id,len,max,warn)=>`<div class="pe-bar ${len>max?'over':''}"><span style="width:${Math.min(100,len/max*100)}%"></span></div><div class="pe-count"><span>${warn||''}</span><span id="${id}" style="color:${len>max?'var(--pink)':'inherit'}">${len}/${max}</span></div>`;
    function briefing(el){
      const c=C(),dis=c.briefing?'':'disabled',all=Object.keys(NETS).every(n=>F.channels.includes(n));
      el.innerHTML=`<div class="pe-box"><b>Canais</b><small>Onde o post vai ser publicado.</small>
          <div class="pe-nets"><label><input type="checkbox" class="chk" id="chAll" ${all?'checked':''} ${dis}>Todos</label>
          ${Object.entries(NETS).map(([k,v])=>`<label title="${esc(v[0])}"><input type="checkbox" class="chk" data-ch="${k}" ${F.channels.includes(k)?'checked':''} ${dis}>${netDot(k,24)}<span class="small">${esc(v[0])}</span></label>`).join('')}</div></div>
        <div class="pe-box"><b>Campanha paga</b><small>Marque quando o post também vai rodar como anúncio.</small>
          <label class="row small"><input type="checkbox" class="chk" id="chPaid" ${F.paid?'checked':''} ${dis}><span class="pe-dot" style="--c:#0866ff;width:22px;height:22px"><i data-lucide="infinity"></i></span>Meta Ads</label>
          <label class="row small" style="margin-top:10px"><input type="checkbox" class="chk" id="chHide" ${F.hide_sponsored?'checked':''} ${dis}>Ocultar "Patrocinado" do preview</label></div>
        <div class="pe-box"><b>Direcionamento criativo (opcional)</b><small>Referências e ideias para guiar a criação.</small>
          <textarea class="input" id="peDir" maxlength="${DIR_MAX}" style="min-height:130px" ${dis} placeholder="Ex.: recadinho no celular como se fosse um alerta da defesa civil falando sobre o final da campanha">${esc(F.direction)}</textarea>${counter('dirN',F.direction.length,DIR_MAX)}</div>
        <div class="pe-box"><b>Direcionamento criativo · anexos (opcional)</b><small>Imagens e links de referência para o processo criativo.</small>
          <div class="tk-refs">${D.refs.map(r=>`<div class="tk-ref">${r.kind==='link'?`<div style="height:76px;display:grid;place-items:center;color:var(--muted)"><i data-lucide="link"></i></div>`:r.kind==='video'?`<video src="${esc(r.url)}" muted></video>`:`<img src="${esc(r.url)}" alt="">`}
            <a href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(r.label||r.url)}">${esc(r.label||r.url)}</a>${c.refs?`<button class="x" data-rmref="${r.id}" aria-label="Remover"><i data-lucide="x" style="width:12px"></i></button>`:''}</div>`).join('')||'<span class="muted small">Nenhum anexo.</span>'}</div>
          ${c.refs?`<div class="row wrap" style="margin-top:10px;gap:8px"><button class="btn btn-ghost btn-sm" id="refUp"><i data-lucide="image-plus"></i>Adicionar mídia</button><input type="file" id="refFile" accept="image/*,video/mp4,video/quicktime" hidden>
            <input class="input" id="refUrl" placeholder="ou colar link (Pinterest, Drive, Canva…)" style="flex:1;min-width:180px"><button class="btn btn-ghost btn-sm" id="refAdd">Adicionar link</button></div>`:''}</div>`;
      const chs=()=>{F.channels=[...el.querySelectorAll('[data-ch]:checked')].map(x=>x.dataset.ch);mark();drawRight();};
      el.querySelectorAll('[data-ch]').forEach(x=>x.onchange=()=>{chs();el.querySelector('#chAll').checked=Object.keys(NETS).every(n=>F.channels.includes(n));});
      const ca=el.querySelector('#chAll');ca.onchange=()=>{el.querySelectorAll('[data-ch]').forEach(x=>x.checked=ca.checked);chs();};
      el.querySelector('#chPaid').onchange=e=>{F.paid=e.target.checked;mark();drawRight();};
      el.querySelector('#chHide').onchange=e=>{F.hide_sponsored=e.target.checked;mark();drawRight();};
      const dir=el.querySelector('#peDir');dir.oninput=()=>{F.direction=dir.value;mark();el.querySelector('#dirN').textContent=dir.value.length+'/'+DIR_MAX;};
      if(c.refs){
        const fi=el.querySelector('#refFile');el.querySelector('#refUp').onclick=()=>fi.click();
        fi.onchange=async()=>{const f=fi.files[0];if(!f)return;PF.toast('Enviando…');try{const url=await PF.upload(f,'tarefa');await act({action:'ref_add',kind:f.type.startsWith('video')?'video':'image',url,label:f.name},'Anexo adicionado.');}catch(e){PF.toast(e.message,'err');}};
        el.querySelector('#refAdd').onclick=()=>act({action:'ref_add',kind:'link',url:el.querySelector('#refUrl').value,label:''},'Link adicionado.');
        el.querySelectorAll('[data-rmref]').forEach(b=>b.onclick=()=>act({action:'ref_del',ref_id:b.dataset.rmref},'Removido.'));
      }
    }

    // ---------- Criação ----------
    function criacao(el){
      const c=C(),dis=c.creation?'':'disabled',v=v0(),semLegenda=NO_CAPTION.includes(F.format);
      el.innerHTML=`<div class="pe-box"><b>Descrição do post ${semLegenda?'<span class="muted tiny">(opcional neste formato)</span>':''}</b><small>A legenda: argumentos que reforçam a promessa principal. Aparece antes da imagem no Facebook e no LinkedIn.</small>
          <textarea class="input" id="peCap" maxlength="${CAP_MAX}" style="min-height:140px" ${dis} placeholder="Escreva a legenda, com emojis e hashtags">${esc(F.caption)}</textarea>${counter('capN',F.caption.length,CAP_MAX,'Ideal: até 500 caracteres')}</div>
        <div class="pe-box"><b>Texto da imagem</b><small>A promessa principal: o texto que o Design coloca na arte. Aparece no preview enquanto a arte não chega.</small>
          <textarea class="input" id="peArt" maxlength="1000" style="min-height:90px" ${dis} placeholder="Ex.: Últimos dias! Sua chance de ganhar uma scooter elétrica está acabando.">${esc(F.art_text)}</textarea>${counter('artN',F.art_text.length,ART_MAX,'Arte boa tem pouco texto')}</div>
        <div class="pe-box"><b>Imagem ou vídeo criado</b><small>A entrega do Design. As versões anteriores ficam guardadas.</small>
          <div class="pe-media">${v?`<div class="th">${v.kind==='video'?`<video src="${esc(v.url)}" muted controls></video>`:`<img src="${esc(v.url)}" alt="">`}</div>
            <div class="small"><b>Versão ${v.version}</b> · ${esc(v.created_by)}<div class="muted tiny">${fdh(v.created_at)}${v.note?' · '+esc(v.note):''}</div>
              <div class="tk-vers">${D.versions.map(x=>`<a class="link tiny" href="${esc(x.url)}" target="_blank" rel="noopener">v${x.version}</a>`).join(' · ')}</div></div>`:'<span class="muted small">Nenhuma arte anexada ainda.</span>'}</div>
          ${c.media?`<div class="row wrap" style="margin-top:10px;gap:8px"><button class="btn btn-primary btn-sm" id="vUp"><i data-lucide="image-plus"></i>${v?'Nova versão':'Adicionar mídia'}</button><input type="file" id="vFile" accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime" hidden>
            <a class="btn btn-ghost btn-sm" href="https://www.canva.com/" target="_blank" rel="noopener"><i data-lucide="palette"></i>Criar no Canva</a>
            <input class="input" id="vUrl" placeholder="ou colar link https://" style="flex:1;min-width:160px"><button class="btn btn-ghost btn-sm" id="vLink">Usar link</button></div>`:''}</div>
        <div class="pe-box"><b>Título (opcional)</b><small>Para anúncios e LinkedIn: a oferta em poucas palavras.</small>
          <input class="input" id="peHead" maxlength="200" value="${esc(F.headline)}" ${dis}></div>
        ${c.creation?'':'<p class="muted tiny">O Copy edita a criação na etapa de Copy; o gestor, até a aprovação.</p>'}`;
      const bind=(id,k,cnt,max)=>{const x=el.querySelector('#'+id);x.oninput=()=>{F[k]=x.value;mark();if(cnt){const n=el.querySelector('#'+cnt);n.textContent=x.value.length+'/'+max;n.style.color=x.value.length>max?'var(--pink)':'';const bar=n.closest('.pe-box').querySelector('.pe-bar');bar.classList.toggle('over',x.value.length>max);bar.firstElementChild.style.width=Math.min(100,x.value.length/max*100)+'%';}drawRight();};};
      bind('peCap','caption','capN',CAP_MAX);bind('peArt','art_text','artN',ART_MAX);bind('peHead','headline');
      if(c.media){
        const fi=el.querySelector('#vFile');el.querySelector('#vUp').onclick=()=>fi.click();
        fi.onchange=async()=>{const f=fi.files[0];if(!f)return;PF.toast('Enviando a arte…');try{const url=await PF.upload(f,'tarefa');await act({action:'version_add',url,kind:f.type.startsWith('video')?'video':'image'},'Arte anexada.');}catch(e){PF.toast(e.message,'err');}};
        el.querySelector('#vLink').onclick=()=>{const u=el.querySelector('#vUrl').value;act({action:'version_add',url:u,kind:/\.(mp4|mov)(\?|$)/i.test(u)?'video':'image'},'Arte anexada.');};
      }
    }
    function historico(el){
      el.innerHTML=D.history.map(h=>`<div class="li" style="align-items:flex-start"><span class="ico sm c-${/ajuste|reprov/.test(h.action)?'pink':/aprovad|publicad/.test(h.action)?'green':'gray'}"><i data-lucide="${h.action==='versao'?'image':/aprovad/.test(h.action)?'check':/publicad/.test(h.action)?'send':'history'}"></i></span>
        <div class="t"><b style="white-space:normal">${esc(ACT[h.action]||h.action)}</b><span>${esc(h.by_name)} · ${fdh(h.created_at)}</span>${h.reason?`<div class="small" style="margin-top:3px;color:var(--soft)">${esc(h.reason)}</div>`:''}</div></div>`).join('')
        ||'<div class="empty"><i data-lucide="history"></i><div>Nada registrado neste post ainda.</div></div>';
    }

    // ---------- direita: preview e comentários ----------
    function drawRight(){
      const box=ov.querySelector('#peR');if(!box)return;
      if(right==='comentarios')return comentarios(box);
      const nets=['facebook','instagram','linkedin'].filter(n=>F.channels.includes(n));
      if(!net||!nets.includes(net))net=nets.includes('instagram')?'instagram':nets[0]||'instagram';
      const v=v0(),item={format:F.format,paid:F.paid&&!F.hide_sponsored,caption:F.caption,art_text:F.art_text,media:v?{url:v.url,kind:v.kind}:null};
      const size={feed:'1080x1350',carrossel_feed:'1080x1350',stories:'1080x1920',carrossel_story:'1080x1920',reels:'1080x1920',banner_site:'1920x720'}[F.format]||'';
      box.innerHTML=`
        ${nets.length>1?`<div class="pe-pv-nets">${nets.map(n=>`<button data-net="${n}" class="${n===net?'on':''}" title="${NETS[n][0]}">${netDot(n,34)}</button>`).join('')}</div>`:''}
        <span class="muted tiny">${esc(nets.length?NETS[net][0]:'Instagram')}${size?' '+size:''} · ${esc(FORMATS[F.format])}</span>
        ${PFPrevia.html(item,{net,profiles:D.profiles,client:D.post.client_name,key:'pe'})}
        ${F.caption&&!['stories','carrossel_story'].includes(F.format)?`<span class="muted tiny">Descrição completa</span><div class="pe-desc">${esc(F.caption)}</div>`:''}`;
      PFPrevia.bind(box);PF.icons();
      box.querySelectorAll('[data-net]').forEach(b=>b.onclick=()=>{net=b.dataset.net;drawRight();});
    }
    function comentarios(box){
      const names=people.map(x=>x.name);
      const fmt=b=>names.length?esc(b).replace(new RegExp('@('+names.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','g'),'<span class="mention">@$1</span>'):esc(b);
      box.style.alignItems='stretch';
      box.innerHTML=`${D.comments.map(c=>`<div class="tk-com"><b>${esc(c.author_name)}</b> <small>${fdh(c.created_at)}</small><div style="white-space:pre-wrap">${fmt(c.body)}</div></div>`).join('')||'<div class="empty" style="padding:20px"><i data-lucide="message-square"></i><div>Este post não tem comentários.<br><span class="tiny">Comentários são internos: o cliente não vê.</span></div></div>'}
        <textarea class="input" id="peCmt" placeholder="Comentar sobre este post… use @ para mencionar alguém" style="min-height:90px"></textarea>
        <div class="tk-ments" id="peMents"></div>
        <button class="btn btn-primary" id="peCmtGo" style="justify-content:center">Salvar comentário</button>`;
      PF.icons();
      const ta=box.querySelector('#peCmt'),mb=box.querySelector('#peMents');
      ta.oninput=()=>{const m=ta.value.slice(0,ta.selectionStart).match(/@([\p{L} ]{0,20})$/u);
        mb.innerHTML=m?people.filter(x=>x.name.toLowerCase().startsWith(m[1].toLowerCase())).slice(0,6).map(x=>`<button type="button" data-n="${esc(x.name)}">@${esc(x.name)}</button>`).join(''):'';
        mb.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{const pos=ta.selectionStart,before=ta.value.slice(0,pos).replace(/@([\p{L} ]{0,20})$/u,'@'+b.dataset.n+' ');ta.value=before+ta.value.slice(pos);mb.innerHTML='';ta.focus();});};
      box.querySelector('#peCmtGo').onclick=async()=>{if(!ta.value.trim())return;await act({action:'comment',body:ta.value},'Comentário salvo.');};
    }

    // ---------- ações ----------
    async function save(){
      const c=C(),body={id:postId,action:'save'};
      if(c.briefing)Object.assign(body,{title:F.title,format:F.format,channels:F.channels,paid:F.paid,hide_sponsored:F.hide_sponsored,direction:F.direction,publish_at:F.publish_at,tags:F.tags});
      if(c.creation)Object.assign(body,{caption:F.caption,art_text:F.art_text,headline:F.headline});
      try{await PF.api('/api/tasks/posts',{method:'PATCH',body});dirty=false;PF.toast('Post salvo.','ok');changed();await load(postId);return true;}
      catch(e){PF.toast(e.message,'err');return false;}
    }
    // Ações imediatas (anexos, arte, comentário, aprovação): guardam antes o que está digitado, para não perder.
    async function act(body,msg){
      if(dirty&&(C().briefing||C().creation)&&!await save())return false;
      try{await PF.api('/api/tasks/posts',{method:'PATCH',body:{id:postId,...body}});if(msg)PF.toast(msg,'ok');changed();await load(postId);return true;}
      catch(e){PF.toast(e.message,'err');return false;}
    }
    async function decide(decision){
      let comment='';
      if(decision==='reprovar'||decision==='ajustes'){
        comment=await PF.prompt(decision==='reprovar'?'Motivo da rejeição (o que precisa mudar):':'O que precisa ser ajustado?',{title:decision==='reprovar'?'Marcar como rejeitado':'Pedir ajustes',multiline:true,required:true,ok:'Confirmar'});
        if(comment===null||comment===undefined)return;
      }else if(decision==='cancelar'&&!await PF.confirm('Cancelar este post? Ele sai da aprovação e da publicação (dá para reabrir depois).',{ok:'Cancelar post',danger:true}))return;
      await act({action:'decision',decision,comment},{aprovar:'Post aprovado.',ajustes:'Ajuste registrado.',reprovar:'Post marcado como rejeitado.',cancelar:'Post cancelado.',reabrir:'Post reaberto.'}[decision]);
    }
    async function duplicar(){if(dirty&&!await askLeave())return;try{const r=await PF.api('/api/tasks/posts',{method:'POST',body:{from:postId}});changed();PF.toast('Post duplicado.','ok');await load(r.id);}catch(e){PF.toast(e.message,'err');}}
    async function excluir(){
      if(!await PF.confirm(`Excluir o post "${D.post.title}"? A arte e os comentários dele também saem.`,{ok:'Excluir',danger:true}))return;
      try{await PF.api('/api/tasks/posts',{method:'DELETE',body:{id:postId}});dirty=false;changed();PF.toast('Post excluído.','ok');
        const sib=D.siblings.filter(x=>x.id!==postId);if(sib.length)load(sib[0].id);else{document.removeEventListener('keydown',onKey);ov.remove();}}catch(e){PF.toast(e.message,'err');}
    }
    async function enviar(){
      const c=C(),v=v0();
      if(D.post.approval==='aprovado')return PF.toast('Este post já está aprovado.','err');
      if(!c.send)return PF.toast(D.post.stage==='revisao'||D.post.stage==='cliente'?'Só o gestor ou a revisão enviam ao cliente.':'O post vai para o cliente depois da Aprovação interna da tarefa.','err');
      if(!v)return PF.toast('Anexe a arte ou o vídeo antes de enviar.','err');
      if(dirty&&!await save())return;
      await loadScript('js/esteira.js');
      PF.Esteira.enviarCliente([{id:postId,post:true,client_id:D.post.client_id,client_name:D.post.client_name,title:D.post.title,last_url:v.url,last_kind:v.kind}],{onDone:()=>{changed();load(postId);}});
    }

    // ---------- Publicar: canal a canal ----------
    function publicar(){
      const c=C(),p=D.post,v=v0(),acc=n=>D.accounts.find(a=>a.network===n);
      const last=n=>{const t=D.publications.flatMap(x=>x.targets.map(g=>({...g,due_at:x.due_at,pub:x.id}))).filter(g=>g.network===n&&g.status!=='cancelled');return t[0];};
      const rows=['facebook','instagram','google','linkedin','site','meta_ads'].filter(n=>n!=='site'||F.channels.includes('site'));
      const nome=n=>n==='meta_ads'?'Meta Ads':n==='facebook'||n==='instagram'?(acc(n)?`${NETS[n][0]} · ${acc(n).username?'@'+acc(n).username:acc(n).name}`:NETS[n][0]):NETS[n][0];
      const conn=n=>n==='meta_ads'?['Apenas manual','man']:(n==='facebook'||n==='instagram')?(acc(n)?['Conectado','ok']:['Não conectado','no']):['Não conectado','no'];
      const sit=n=>{const g=last(n);if(g)return PF.badge(...(PUBST[g.status]||[g.status,'gray']));if(p.pub_manual[n])return PF.badge('Publicado (manual)','green');return PF.badge('Não publicado','gray');};
      const auto=n=>(n==='facebook'||n==='instagram')&&!!acc(n);
      const def=(p.publish_at&&p.publish_at.length>10&&p.publish_at>new Date().toISOString().slice(0,16))?p.publish_at:new Date(Date.now()+3600000-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
      const m=PF.modal(`<div class="modal-head"><div class="row" style="gap:12px">${fmtBox(F.format,'sm')}<div><h3>${esc(p.title)}</h3><p class="muted small" style="max-width:520px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(F.caption||F.art_text||'Sem legenda')}</p>
          <p class="muted tiny">${esc(p.client_name)} · ${esc(FORMATS[F.format])}${p.publish_at?' · veiculação '+esc(p.publish_at.replace('T',' ').split(' ')[0].split('-').reverse().join('/')):''}</p></div></div><button class="icon-btn" id="pbX"><i data-lucide="x"></i></button></div>
        ${!c.publish?`<div class="tk-alert cli" style="margin-bottom:12px">${p.approval!=='aprovado'?'<b>A publicação libera depois que o post for aprovado</b> (pelo cliente ou marcado como aprovado).':'Só quem tem acesso a Publicações publica ou agenda.'}</div>`:''}
        ${c.publish&&!v?'<div class="tk-alert adj" style="margin-bottom:12px">O post não tem arte anexada: só dá para marcar como publicado.</div>':''}
        <div class="row small muted" style="display:grid;grid-template-columns:24px minmax(0,1.4fr) 90px minmax(0,1.3fr) 100px;gap:10px;padding:0 12px 6px"><span></span><span>Canal</span><span>Situação</span><span>Ação</span><span></span></div>
        ${rows.map(n=>{const g=last(n),busy=g&&['queued','processing','publishing'].includes(g.status),cn=conn(n);
          return `<div class="pe-ch"><input type="checkbox" class="chk" data-pk="${n}" ${!c.publish?'disabled':''}>
            <div class="nm">${n==='meta_ads'?'<span class="pe-dot" style="--c:#0866ff;width:26px;height:26px"><i data-lucide="infinity"></i></span>':netDot(n)}<span style="overflow:hidden;text-overflow:ellipsis">${esc(nome(n))}</span></div>
            <div>${sit(n)}${g&&g.permalink?` <a class="link tiny" href="${esc(g.permalink)}" target="_blank" rel="noopener">ver</a>`:''}${busy&&g.status==='queued'?`<div class="tiny muted">${fdh(g.due_at)} · <button class="link tiny" data-cancel="${g.pub}">cancelar</button></div>`:''}${g&&g.error?`<div class="tiny" style="color:var(--pink)">${esc(g.error)}</div>`:''}</div>
            <div class="row" style="gap:6px;flex-wrap:wrap"><select class="select-in" data-ac="${n}" disabled>
              ${auto(n)&&v?'<option value="now">Publicar agora</option><option value="schedule">Agendar</option>':''}<option value="mark">Marcar como publicado</option>${p.pub_manual[n]?'<option value="unmark">Desmarcar publicado</option>':''}</select>
              <input class="input" type="datetime-local" data-dt="${n}" value="${esc(def)}" hidden style="width:auto;color-scheme:dark"></div>
            <span class="cn ${cn[1]}">● ${cn[0]}${cn[1]==='no'&&(n==='facebook'||n==='instagram')?`<br><a class="link tiny" href="configuracoes.html" target="_blank">conectar</a>`:''}</span></div>`;}).join('')}
        <div class="modal-foot" style="align-items:center"><span class="muted tiny" style="margin-right:auto">LinkedIn, Google, site e Meta Ads ainda não têm integração: publique por lá e marque aqui.</span>
          <button class="btn btn-ghost" id="pbCancel">Fechar</button>${c.publish?'<button class="btn btn-primary" id="pbGo"><i data-lucide="send"></i>Executar</button>':''}</div>`,{wide:true});
      m.el.style.width='min(980px,100%)';PF.icons();
      const touched=()=>[...m.el.querySelectorAll('[data-pk]:checked')].length>0;
      const fechar=async()=>{if(touched()&&!await askLeave())return;m.close();};
      m.el.querySelector('#pbX').onclick=fechar;m.el.querySelector('#pbCancel').onclick=fechar;
      m.el.querySelectorAll('[data-pk]').forEach(x=>x.onchange=()=>{const n=x.dataset.pk,sel=m.el.querySelector(`[data-ac="${n}"]`);sel.disabled=!x.checked;m.el.querySelector(`[data-dt="${n}"]`).hidden=!(x.checked&&sel.value==='schedule');});
      m.el.querySelectorAll('[data-ac]').forEach(s=>s.onchange=()=>{m.el.querySelector(`[data-dt="${s.dataset.ac}"]`).hidden=s.value!=='schedule';});
      m.el.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async()=>{if(!await PF.confirm('Cancelar este agendamento?'))return;
        try{await PF.api('/api/publications',{method:'DELETE',body:{id:b.dataset.cancel}});PF.toast('Agendamento cancelado.','ok');m.close();changed();await load(postId);publicar();}catch(e){PF.toast(e.message,'err');}});
      const goBtn=m.el.querySelector('#pbGo');
      if(goBtn)goBtn.onclick=async()=>{
        const pick=[...m.el.querySelectorAll('[data-pk]:checked')].map(x=>{const n=x.dataset.pk;return {n,ac:m.el.querySelector(`[data-ac="${n}"]`).value,dt:m.el.querySelector(`[data-dt="${n}"]`).value};});
        if(!pick.length)return PF.toast('Marque pelo menos um canal.','err');
        const now=pick.filter(x=>x.ac==='now').map(x=>x.n),sched=pick.filter(x=>x.ac==='schedule'),mk=pick.filter(x=>x.ac==='mark').map(x=>x.n),un=pick.filter(x=>x.ac==='unmark').map(x=>x.n);
        if(now.length&&!await PF.confirm('Publicar agora no '+now.map(n=>NETS[n][0]).join(' e ')+'?',{ok:'Publicar agora'}))return;
        goBtn.disabled=true;
        try{
          const fmt=F.format==='reels'||(v&&v.kind==='video'&&F.format==='feed')?'reels':['stories','carrossel_story'].includes(F.format)?'stories':'post';
          const base=async()=>({clientId:p.client_id,postId,title:p.title,caption:F.caption,format:fmt,media:[{url:v.url,kind:v.kind,...await mediaSize(v)}]});
          if(now.length)await PF.api('/api/publications',{method:'POST',body:{...await base(),networks:now,mode:'now'}});
          const byTime={};for(const x of sched)(byTime[x.dt]=byTime[x.dt]||[]).push(x.n);
          for(const [dt,nets] of Object.entries(byTime)){if(!dt)throw Error('Escolha a data e a hora do agendamento.');await PF.api('/api/publications',{method:'POST',body:{...await base(),networks:nets,mode:'schedule',dueAt:new Date(dt).getTime()}});}
          if(mk.length)await PF.api('/api/tasks/posts',{method:'PATCH',body:{id:postId,action:'mark_published',networks:mk}});
          if(un.length)await PF.api('/api/tasks/posts',{method:'PATCH',body:{id:postId,action:'mark_published',networks:un,undo:true}});
          PF.toast('Pronto.','ok');m.close();changed();load(postId);
        }catch(e){PF.toast(e.message,'err');goBtn.disabled=false;}
      };
    }

    load();
  }
  PF.Post={open,fmtBox,FORMATS,APR};
})();
