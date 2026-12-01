/* Painel da TAREFA — o mesmo registro em Gestão, Copy, Design e Revisão.
   PF.Tarefa.open(id,{onChange})        abre o painel (mostra só o que a pessoa pode fazer nesta etapa)
   PF.Tarefa.nova({client_id,meeting_id,onDone})   formulário de nova tarefa (Gestão)
   PF.upload(file,purpose)              envia para o Cloudinary (ou embute imagem pequena, se não houver) */
(function(){
  const esc=PF.esc;
  // Mesmas etapas de db/tarefas.ts (STAGES / STAGE_LABEL).
  const STAGES=[['gestao','Briefing'],['copy','Copy'],['rev_copy','Revisão da copy'],['video','Videomaker'],['design','Design'],['revisao','Aprovação interna'],['cliente','Aprovação do cliente'],['aprovada','Aprovada']];
  const SCOLOR={gestao:'gray',copy:'purple',rev_copy:'yellow',video:'pink',design:'blue',revisao:'orange',cliente:'orange',aprovada:'green'};
  const CAT={social:'Social Media',campanha:'Campanha',video_organico:'Vídeo orgânico',video_campanha:'Vídeo de campanha',projeto:'Projeto (site, e-commerce, branding)'},FMT={feed:'Feed',stories:'Stories',reels:'Reels'},CH={instagram:'Instagram',facebook:'Facebook',ambos:'Instagram + Facebook'};
  const ACT={criada:'Criou a tarefa',enviada:'Enviou',ajuste:'Pediu ajuste',versao:'Anexou entrega',liberada:'Liberou para o cliente',aprovada:'Aprovada',cliente_ajustes:'Cliente pediu ajustes',cliente_reprovou:'Cliente reprovou',importada:'Importada do eKyte'};
  PF.taskStage=(s)=>PF.badge((STAGES.find(x=>x[0]===s)||[s,s])[1],SCOLOR[s]||'gray');
  PF.taskMeta={CAT,FMT,CH,STAGES};
  let people=null;const getPeople=async()=>people||(people=(await PF.api('/api/people')).people);

  // ---------- upload ----------
  async function shrink(file,max=1600,q=.8){
    const img=await createImageBitmap(file);const k=Math.min(1,max/img.width);const c=document.createElement('canvas');
    c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return new Promise(r=>c.toBlob(r,'image/jpeg',q));
  }
  const dataUrl=b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b);});
  PF.upload=async function(file,purpose='tarefa',onProgress){
    const r=await fetch('/api/media?purpose='+purpose,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:file.name,type:file.type,size:file.size})});
    const d=await r.json().catch(()=>({}));
    if(r.status===503){ // sem Cloudinary: imagem/PDF pequeno vai embutido
      if(file.type.startsWith('video/'))throw Error('Para vídeo, o Cloudinary precisa estar configurado. Use um link do Drive por enquanto.');
      let u=await dataUrl(file.type.startsWith('image/')?await shrink(file):file);
      if(u.length>880000&&file.type.startsWith('image/'))u=await dataUrl(await shrink(file,1100,.65));
      if(u.length>880000)throw Error('Arquivo grande demais sem o Cloudinary. Use um link.');
      return u;
    }
    if(!r.ok)throw Error(d.error||'Falha no envio.');
    const fd=new FormData();for(const [k,v] of Object.entries(d.upload.fields))fd.append(k,v);fd.append('file',file);
    return new Promise((ok,bad)=>{const x=new XMLHttpRequest();x.open('POST',d.upload.url);
      x.upload.onprogress=e=>e.lengthComputable&&onProgress&&onProgress(Math.round(e.loaded/e.total*100));
      x.onload=()=>{try{const j=JSON.parse(x.responseText);x.status<300?ok(j.secure_url):bad(Error(j.error?.message||'Falha no envio.'));}catch{bad(Error('Falha no envio.'));}};
      x.onerror=()=>bad(Error('Falha de conexão.'));x.send(fd);});
  };
  const media=(url,kind,cls='')=>kind==='video'?`<video src="${esc(url)}" controls class="${cls}"></video>`:`<img src="${esc(url)}" alt="" class="${cls}">`;

  // ---------- estilos do painel ----------
  if(!document.getElementById('tk-css')){const st=document.createElement('style');st.id='tk-css';st.textContent=`
    .tk-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.tk-grid .full{grid-column:1/-1}
    .tk-ro{background:var(--panel);border:1px solid var(--line);border-radius:9px;padding:10px 12px;font-size:13px;white-space:pre-wrap;line-height:1.5;min-height:38px}
    .tk-refs{display:flex;flex-wrap:wrap;gap:8px}
    .tk-ref{position:relative;width:110px;border:1px solid var(--line-2);border-radius:9px;overflow:hidden;background:var(--panel);font-size:11px}
    .tk-ref img,.tk-ref video{width:100%;height:76px;object-fit:cover;display:block}
    .tk-ref a{display:block;padding:5px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--soft)}
    .tk-ref .x{position:absolute;top:3px;right:3px;width:20px;height:20px;border-radius:50%;background:rgba(0,0,0,.7);color:#fff;display:grid;place-items:center}
    .tk-prev{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}
    .tk-frame{border-radius:12px;overflow:hidden;background:#000;border:1px solid var(--line-2);display:grid;place-items:center}
    .tk-frame.feed{aspect-ratio:4/5}.tk-frame.stories,.tk-frame.reels{aspect-ratio:9/16;max-height:520px}
    .tk-frame img,.tk-frame video{width:100%;height:100%;object-fit:contain}
    .tk-vers{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
    .tk-vers button{border:1px solid var(--line-2);border-radius:7px;padding:4px 9px;font-size:12px;color:var(--soft)}
    .tk-vers button.on{border-color:var(--orange);color:#fff;background:var(--orange-soft)}
    .tk-alert{border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:12px;border:1px solid}
    .tk-alert.adj{background:rgba(244,63,94,.1);border-color:rgba(244,63,94,.4)}
    .tk-alert.cli{background:rgba(255,88,11,.1);border-color:rgba(255,88,11,.4)}
    .tk-foot{position:sticky;bottom:-22px;background:var(--panel-2);border-top:1px solid var(--line);margin:18px -22px -22px;padding:10px 22px;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;align-items:center}
    .tk-nav{display:flex;align-items:center;gap:6px;margin-right:auto;flex-wrap:wrap}
    .tk-arrow{width:32px;height:32px;border-radius:50%;border:1px solid var(--line-2);display:grid;place-items:center;color:#fff;background:var(--panel)}
    .tk-arrow:hover:not(:disabled){border-color:var(--orange);background:var(--orange-soft)}.tk-arrow:disabled{opacity:.3;cursor:not-allowed}
    .tk-stage{display:flex;align-items:center;gap:8px;padding:4px 10px 4px 5px;border-radius:99px;border:1px solid var(--line-2);background:var(--panel);text-align:left;color:#fff}
    .tk-stage:hover{border-color:var(--orange)}
    .tk-stage small,.tk-due small{display:block;font-size:10.5px;color:var(--muted);line-height:1.1}.tk-stage b{font-size:13px}
    .tk-due{padding-left:12px;margin-left:4px;border-left:1px solid var(--line);font-size:12.5px}
    .tk-com{border-left:2px solid var(--line-2);padding:4px 10px;margin-bottom:10px;font-size:13px}
    .tk-com b{font-size:12.5px}.tk-com small{color:var(--muted);font-size:11px}
    .tk-com .mention{color:var(--orange);font-weight:600}
    .tk-ments{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}
    .tk-ments button{font-size:11.5px;border:1px solid var(--line-2);border-radius:99px;padding:2px 8px;color:var(--soft)}
    .tk-body{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:22px;align-items:start}
    .tk-side{position:sticky;top:0;display:flex;flex-direction:column;align-items:center;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px}
    .tk-side h4{margin:0;font-size:12px;text-transform:uppercase;letter-spacing:.1em;color:var(--muted);align-self:flex-start}
    .tk-side .pv-phone{max-width:276px;font-size:12px}.tk-side .pv-tall{max-width:240px}
    .tk-nets{display:inline-flex;background:var(--panel-2);border:1px solid var(--line-2);border-radius:99px;padding:3px}
    .tk-nets button{border:0;background:none;color:var(--muted);border-radius:99px;padding:5px 12px;font-size:12px;font-weight:600}
    .tk-nets button.on{background:#fff;color:#111}
    .tk-only-small{display:none}
    .tk-pub{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:10px}
    .tk-lock{text-align:center;padding:26px 16px;border:1px dashed var(--line-2);border-radius:14px}
    .tk-lock .lucide{width:28px;height:28px;color:var(--muted)}
    .tk-pop{position:fixed;z-index:80;background:var(--panel-2);border:1px solid var(--line-2);border-radius:10px;box-shadow:0 20px 50px #000a;padding:6px;min-width:220px}
    .tk-pop button{display:flex;gap:9px;align-items:center;width:100%;text-align:left;padding:8px 10px;border-radius:7px;font-size:13px;color:var(--soft)}
    .tk-pop button:hover{background:var(--panel);color:#fff}.tk-pop hr{border:0;border-top:1px solid var(--line);margin:4px 0}.tk-pop .lucide{width:15px;height:15px}
    @media(max-width:1000px){.tk-body{grid-template-columns:minmax(0,1fr)}.tk-side{display:none}.tk-only-small{display:inline-flex}}
    @media(max-width:760px){.tk-grid,.tk-prev{grid-template-columns:1fr}}`;document.head.appendChild(st);}

  const loadPrevia=()=>window.PFPrevia?Promise.resolve():new Promise(ok=>{const sc=document.createElement('script');sc.src='js/previa.js';sc.onload=ok;sc.onerror=ok;document.head.appendChild(sc);});
  // ---------- painel ----------
  async function open(id,{onChange}={}){
    let D,tab=sessionStorage.getItem('pf-tk-tab')||'detalhes',verSel=null,dirty=false;
    const m=PF.modal('<div class="empty"><i data-lucide="loader"></i><div>Abrindo a tarefa…</div></div>',{side:true,wide:true});
    m.el.style.width='min(1240px,100%)';
    let net='';  // rede mostrada na prévia (instagram | facebook)
    const ps=await getPeople().catch(()=>[]);
    async function load(){
      try{D=await PF.api('/api/tasks?id='+encodeURIComponent(id));}catch(e){m.el.innerHTML=`<div class="empty"><i data-lucide="search-x"></i><div>${esc(e.message)}</div><button class="btn btn-ghost" data-close style="margin-top:12px">Voltar</button></div>`;m.el.querySelector('[data-close]').onclick=m.close;PF.icons();return;}
      dirty=false;draw();
    }
    const T=()=>D.task,C=()=>D.can;
    const collect=()=>{const o={};m.el.querySelectorAll('[data-f]').forEach(i=>{if(!i.disabled)o[i.dataset.f]=i.value;});return o;};
    async function save(silent){
      const body=collect();if(!Object.keys(body).length)return true;
      try{await PF.api('/api/tasks',{method:'PATCH',body:{id,action:'save',...body}});dirty=false;if(!silent)PF.toast('Tarefa salva.','ok');onChange&&onChange();return true;}
      catch(e){PF.toast(e.message,'err');return false;}
    }
    async function act(body,msg){
      try{await PF.api('/api/tasks',{method:'PATCH',body:{id,...body}});if(msg)PF.toast(msg,'ok');onChange&&onChange();await load();return true;}
      catch(e){PF.toast(e.message,'err');return false;}
    }
    function draw(){
      const t=T();
      const lastAdj=D.history.find(h=>h.action==='ajuste');
      const ativos=D.posts.filter(x=>x.approval!=='cancelado');
      const tabs=[['detalhes','Detalhes'],['posts',`Posts (${ativos.length})`],['midias',`Mídias (${D.versions.length})`],['comentarios',`Comentários (${D.comments.length})`],['historico','Histórico']];
      if(!tabs.some(x=>x[0]===tab))tab='detalhes';
      m.el.innerHTML=`
        <div class="modal-head"><div style="min-width:0">
          <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-close><i data-lucide="arrow-left"></i>Voltar</button>${PF.taskStage(t.stage)}<span class="muted small">${esc(t.client_name)}</span></div>
          <h3 style="margin-top:8px">${esc(t.title)}</h3>
          <p class="muted small">${CAT[t.category]} · ${D.posts.filter(x=>x.approval!=='cancelado').length} post(s)${t.due_date?' · prazo '+t.due_date.split('-').reverse().join('/'):''}${t.assignee_name?' · com '+esc(t.assignee_name):''}</p></div>
          <button class="icon-btn" data-close title="Fechar"><i data-lucide="x"></i></button></div>
        ${['ajustes','reprovada'].includes(t.client_status)&&t.stage==='revisao'?`<div class="tk-alert cli"><b>${t.client_status==='reprovada'?'O cliente reprovou':'O cliente pediu ajustes'}:</b> ${esc(t.client_feedback)}<div class="tiny" style="margin-top:4px">Use a seta ‹ no rodapé para voltar a tarefa para quem corrige (Copy, Design ou Videomaker).</div></div>`:''}
        ${lastAdj&&['copy','rev_copy','video','design'].includes(t.stage)&&lastAdj.to_stage===t.stage?`<div class="tk-alert adj"><b>Ajuste pedido por ${esc(lastAdj.by_name)}:</b> ${esc(lastAdj.reason)}</div>`:''}
        <div style="min-width:0">
        <div class="tabs">${tabs.map(([k,l])=>`<button data-tab="${k}" class="${k===tab?'on':''}">${l}</button>`).join('')}</div>
        <div id="tkPane"></div></div>
        <div class="tk-foot" id="tkFoot"></div>`;
      const pane=m.el.querySelector('#tkPane');
      ({detalhes,posts,midias,comentarios,historico})[tab](pane);
      footer(m.el.querySelector('#tkFoot'));
      PF.icons();
      m.el.querySelectorAll('[data-close]').forEach(b=>b.onclick=async()=>{if(dirty&&!await PF.confirm('Há alterações não salvas. Sair mesmo assim?',{ok:'Sair sem salvar',danger:true}))return;m.close();});
      m.el.querySelectorAll('[data-tab]').forEach(b=>b.onclick=async()=>{if(dirty&&!await save(true))return;tab=b.dataset.tab;sessionStorage.setItem('pf-tk-tab',tab);await load();});
      m.el.querySelectorAll('[data-f]').forEach(i=>i.addEventListener('input',()=>{dirty=true;}));
    }
    const fld=(f,label,val,{type='text',ro=false,list=null,full=false,rows=null}={})=>`<label class="field ${full?'full':''}"><span>${label}</span>${
      ro?`<div class="tk-ro">${esc(list?(list.find(o=>o[0]===val)||['',val||'—'])[1]:val||'—')}</div>`
      :list?`<select class="select-in" data-f="${f}">${list.map(([k,l])=>`<option value="${esc(k)}" ${k===val?'selected':''}>${esc(l)}</option>`).join('')}</select>`
      :rows?`<textarea class="input" data-f="${f}" style="min-height:${rows}px">${esc(val||'')}</textarea>`
      :`<input class="input" data-f="${f}" type="${type}" value="${esc(val||'')}">`}</label>`;

    function detalhes(p){
      const t=T(),ro=!C().editBase;
      const meets=[['','— sem reunião —'],...(D.meeting?[[D.meeting.id,D.meeting.title]]:[])];
      p.innerHTML=`<div class="tk-grid">
        ${fld('title','Título',t.title,{ro,full:true})}
        ${fld('description','Descrição',t.description,{ro,full:true,rows:80})}
        ${fld('responsible_id','Responsável (Gestão)',t.responsible_id,{ro,list:[['','—'],...ps.map(x=>[x.id,x.name])]})}
        ${fld('objective','Objetivo',t.objective,{ro,full:true,rows:50})}
        ${fld('due_date','Prazo de execução',t.due_date,{ro,type:'date'})}
        ${fld('publish_date','Data prevista de publicação',t.publish_date,{ro,type:'date'})}
        ${fld('category','Categoria',t.category,{ro,list:Object.entries(CAT)})}
        ${String(t.category).startsWith('video')?`${fld('needs_capture','Precisa de captação?',String(t.needs_capture||0),{ro,list:[['0','Não'],['1','Sim']]})}
        ${fld('capture_id','Responsável pela captação',t.capture_id,{ro,list:[['','—'],...ps.map(x=>[x.id,x.name])]})}
        ${fld('editor_id','Responsável pela edição',t.editor_id,{ro,list:[['','—'],...ps.map(x=>[x.id,x.name])]})}`:''}
        <label class="field"><span>Reunião de origem</span><div class="tk-ro">${D.meeting?esc(D.meeting.title)+' · '+D.meeting.date.split('-').reverse().join('/'):'—'}</div></label>
      </div>${ro?'<p class="muted tiny" style="margin-top:8px">Só a Gestão edita estes campos.</p>':''}
      <h4 style="margin:20px 0 10px">Briefing da tarefa</h4><div id="tkBrief"></div>`;
      briefing(p.querySelector('#tkBrief'));
    }
    function briefing(p){
      const t=T(),ed=C().editCopy;
      p.innerHTML=`<div class="stack">
        ${String(t.category).startsWith('video')?`<div class="field"><span>Roteiro do vídeo</span>${ed?`<textarea class="input" data-f="script" style="min-height:140px" placeholder="Cenas, falas, tomadas e o que precisa ser captado">${esc(t.script||'')}</textarea>`:`<div class="tk-ro">${esc(t.script||'—')}</div>`}</div>`:''}
        <div class="field"><span>Direcionamento estratégico (Gestão)</span>${C().editBase?`<textarea class="input" data-f="strategy" style="min-height:90px">${esc(t.strategy)}</textarea>`:`<div class="tk-ro">${esc(t.strategy||'—')}</div>`}</div>
        <div class="field"><span>Complemento do briefing (Copy)</span>${ed?`<textarea class="input" data-f="copy_notes" style="min-height:80px" placeholder="Instruções extras, tom, o que evitar…">${esc(t.copy_notes)}</textarea>`:`<div class="tk-ro">${esc(t.copy_notes||'—')}</div>`}</div>
        <div class="field"><span>Referências (${D.refs.length})</span>
          <div class="tk-refs">${D.refs.map(r=>`<div class="tk-ref">${r.kind==='link'?`<div style="height:76px;display:grid;place-items:center;color:var(--muted)"><i data-lucide="link"></i></div>`:media(r.url,r.kind)}
            <a href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(r.label||r.url)}">${esc(r.label||r.url)}</a>${C().addRefs?`<button class="x" data-rmref="${r.id}"><i data-lucide="x" style="width:12px"></i></button>`:''}</div>`).join('')||'<span class="muted small">Nenhuma referência.</span>'}</div>
          ${C().addRefs?`<div class="row wrap" style="margin-top:8px"><input class="input" id="refUrl" placeholder="Colar link (Pinterest, Drive, YouTube…)" style="flex:1;min-width:200px"><input class="input" id="refLbl" placeholder="Descrição" style="width:160px">
            <button class="btn btn-ghost btn-sm" id="refAdd">Adicionar link</button><button class="btn btn-ghost btn-sm" id="refUp"><i data-lucide="upload"></i>Imagem/vídeo</button><input type="file" id="refFile" accept="image/*,video/mp4,video/quicktime" hidden></div>`:''}
        </div></div>`;
      if(C().addRefs){
        p.querySelector('#refAdd').onclick=()=>act({action:'ref_add',kind:'link',url:p.querySelector('#refUrl').value,label:p.querySelector('#refLbl').value},'Referência adicionada.');
        const fi=p.querySelector('#refFile');p.querySelector('#refUp').onclick=()=>fi.click();
        fi.onchange=async()=>{const f=fi.files[0];if(!f)return;PF.toast('Enviando…');try{const url=await PF.upload(f,'tarefa');await act({action:'ref_add',kind:f.type.startsWith('video')?'video':'image',url,label:f.name},'Referência adicionada.');}catch(e){PF.toast(e.message,'err');}};
        p.querySelectorAll('[data-rmref]').forEach(b=>b.onclick=()=>act({action:'ref_del',ref_id:b.dataset.rmref},'Removida.'));
      }
    }
    // ---------- Posts da tarefa (os "formulários" do eKyte) ----------
    const loadPost=()=>window.PF.Post?Promise.resolve():new Promise(ok=>{const sc=document.createElement('script');sc.src='js/post.js';sc.onload=ok;sc.onerror=ok;document.head.appendChild(sc);});
    const PUBL={failed:['Falhou','solid-red'],scheduled:['Agendado','blue'],published:['Publicado','green']};
    const APRL={'':['Não enviado','gray'],aguardando:['Aguardando o cliente','yellow'],aprovado:['Aprovado','green'],ajustes:['Ajustes pedidos','orange'],reprovado:['Rejeitado (revisar)','solid-red'],cancelado:['Cancelado','gray']};
    let pickPosts=new Set();
    async function openPost(pid){
      if(dirty&&!await save(true))return;
      await loadPost();PF.Post.open(pid,{onChange:()=>{onChange&&onChange();load();}});
    }
    function posts(p){
      const t=T(),c=C(),list=D.posts;
      const manager=c.editBase&&t.stage!=='aprovada',canSend=c.share;
      pickPosts=new Set([...pickPosts].filter(id=>list.some(x=>x.id===id)));
      const fmtB=f=>window.PF.Post?PF.Post.fmtBox(f,'sm'):`<span class="muted tiny">${esc(f)}</span>`;
      if(!window.PF.Post){loadPost().then(()=>{if(tab==='posts')posts(p);});}
      const quando=x=>x.publish_at?x.publish_at.slice(0,10).split('-').reverse().join('/')+(x.publish_at.length>10?' '+x.publish_at.slice(11,16):''):'—';
      p.innerHTML=`<div class="row wrap" style="gap:8px;margin-bottom:12px">
          ${manager?'<button class="btn btn-primary btn-sm" id="psNew"><i data-lucide="plus"></i>Novo post</button>':''}
          ${canSend?`<button class="btn btn-ghost btn-sm" id="psSend" ${pickPosts.size?'':'disabled'}><i data-lucide="forward"></i>Enviar ${pickPosts.size||''} selecionado(s) ao cliente</button>`:''}
          <span class="muted small" style="margin-left:auto">${list.filter(x=>x.approval==='aprovado').length} de ${list.filter(x=>x.approval!=='cancelado').length} aprovados</span></div>
        <div class="table-wrap"><table class="tbl"><thead><tr>${canSend?'<th style="width:28px"></th>':''}<th>Post</th><th class="right"><i data-lucide="message-square" style="width:14px"></i></th><th>Veiculação</th><th>Aprovação</th><th>Publicação</th><th></th></tr></thead><tbody>
        ${list.map(x=>`<tr style="${x.approval==='cancelado'?'opacity:.5':''}">
          ${canSend?`<td><input type="checkbox" class="chk" data-pp="${x.id}" ${pickPosts.has(x.id)?'checked':''} ${!x.versions||['aprovado','cancelado'].includes(x.approval)?'disabled title="Precisa de arte e não pode estar aprovado"':''}></td>`:''}
          <td><div class="row" style="gap:10px;cursor:pointer" data-op="${x.id}">${x.last_url?(x.last_kind==='video'?'<span class="thumb-ph" style="width:48px;height:56px"><i data-lucide="film"></i></span>':`<img src="${esc(x.last_url)}" alt="" style="width:48px;height:56px;object-fit:cover;border-radius:7px">`):fmtB(x.format)}
            <div style="min-width:0"><b class="small link">${esc(x.title)}</b><div class="muted tiny">${esc((window.PF.Post&&PF.Post.FORMATS[x.format])||x.format)} · ${(x.channels||[]).length} canal(is)${x.paid?' · Meta Ads':''}</div>
            ${(x.tags||[]).length?`<div class="row wrap" style="gap:4px;margin-top:3px">${x.tags.map(g=>`<span class="badge gray" style="font-size:10px">${esc(g)}</span>`).join('')}</div>`:''}</div></div></td>
          <td class="right small">${x.comments||''}</td>
          <td class="small">${quando(x)}</td>
          <td>${PF.badge(...(APRL[x.approval]||APRL['']))}${x.approval_note&&['ajustes','reprovado'].includes(x.approval)?`<div class="tiny" style="color:var(--soft);max-width:220px;margin-top:3px">${esc(x.approval_note.slice(0,120))}</div>`:''}</td>
          <td>${x.pub_status?PF.badge(...PUBL[x.pub_status]):Object.keys(x.pub_manual||{}).length?PF.badge('Publicado','green'):'<span class="muted small">Não publicado</span>'}</td>
          <td class="right"><button class="icon-btn" data-pm="${x.id}" title="Ações do post"><i data-lucide="more-horizontal"></i></button></td></tr>`).join('')}</tbody></table></div>
        <p class="muted tiny" style="margin-top:10px">Cada post tem o seu briefing, a sua criação (legenda, texto da imagem e arte), a sua aprovação e a sua publicação. A etapa (Copy, Design, Aprovação interna…) é da tarefa toda.</p>`;
      PF.icons();
      p.querySelectorAll('[data-op]').forEach(r=>r.onclick=()=>openPost(r.dataset.op));
      p.querySelectorAll('[data-pp]').forEach(x=>x.onchange=()=>{x.checked?pickPosts.add(x.dataset.pp):pickPosts.delete(x.dataset.pp);posts(p);});
      const nw=p.querySelector('#psNew');if(nw)nw.onclick=async()=>{try{const r=await PF.api('/api/tasks/posts',{method:'POST',body:{task_id:id}});onChange&&onChange();await load();openPost(r.id);}catch(e){PF.toast(e.message,'err');}};
      const sd=p.querySelector('#psSend');if(sd)sd.onclick=()=>enviarPosts(list.filter(x=>pickPosts.has(x.id)));
      p.querySelectorAll('[data-pm]').forEach(b=>b.onclick=e=>postMenu(e.currentTarget,list.find(x=>x.id===b.dataset.pm)));
    }
    async function enviarPosts(sel){
      if(!sel.length)return PF.toast('Escolha os posts.','err');
      if(!PF.Esteira)await new Promise((ok,bad)=>{const sc=document.createElement('script');sc.src='js/esteira.js';sc.onload=ok;sc.onerror=bad;document.head.appendChild(sc);});
      const t=T();PF.Esteira.enviarCliente(sel.map(x=>({id:x.id,post:true,client_id:t.client_id,client_name:t.client_name,title:x.title,last_url:x.last_url,last_kind:x.last_kind})),{onDone:()=>{pickPosts.clear();onChange&&onChange();load();}});
    }
    // Menu "…" do post: editar, duplicar, enviar, publicar, marcar como rejeitado / aprovado / cancelado, excluir.
    function postMenu(anchor,x){
      document.querySelectorAll('.tk-pop').forEach(e=>e.remove());
      const c=C(),rv=c.approveManual||c.adjust||c.share||PF.user.admin||(PF.user.areas||[]).includes('revisao')||c.editBase;
      const decide=async(decision)=>{let comment='';
        if(decision==='reprovar'){comment=await PF.prompt('Motivo da rejeição (o que precisa mudar):',{title:'Marcar como rejeitado',multiline:true,required:true,ok:'Confirmar'});if(comment===null||comment===undefined)return;}
        if(decision==='cancelar'&&!await PF.confirm(`Cancelar o post "${x.title}"?`,{ok:'Cancelar post',danger:true}))return;
        try{await PF.api('/api/tasks/posts',{method:'PATCH',body:{id:x.id,action:'decision',decision,comment}});PF.toast('Feito.','ok');onChange&&onChange();load();}catch(e){PF.toast(e.message,'err');}};
      const raw=[['Editar post','pencil',()=>openPost(x.id)],
        c.editBase&&t0().stage!=='aprovada'&&['Duplicar post','copy',async()=>{try{await PF.api('/api/tasks/posts',{method:'POST',body:{from:x.id}});PF.toast('Post duplicado.','ok');onChange&&onChange();load();}catch(e){PF.toast(e.message,'err');}}],
        null,
        c.share&&x.versions&&!['aprovado','cancelado'].includes(x.approval)&&['Enviar para aprovação','forward',()=>enviarPosts([x])],
        ['Publicar','calendar-check',async()=>{await loadPost();PF.Post.open(x.id,{onChange:()=>{onChange&&onChange();load();}});}],
        null,
        rv&&x.approval!=='reprovado'&&['Marcar como rejeitado','circle-x',()=>decide('reprovar')],
        rv&&x.approval!=='aprovado'&&['Marcar como aprovado','circle-check',()=>decide('aprovar')],
        rv&&x.approval!=='cancelado'&&['Marcar como cancelado','ban',()=>decide('cancelar')],
        rv&&x.approval==='cancelado'&&['Reabrir post','rotate-ccw',()=>decide('reabrir')],
        c.editBase&&x.approval!=='aprovado'&&D.posts.length>1&&null,
        c.editBase&&x.approval!=='aprovado'&&D.posts.length>1&&['Excluir post','trash-2',async()=>{if(!await PF.confirm(`Excluir o post "${x.title}"?`,{ok:'Excluir',danger:true}))return;try{await PF.api('/api/tasks/posts',{method:'DELETE',body:{id:x.id}});PF.toast('Post excluído.','ok');onChange&&onChange();load();}catch(e){PF.toast(e.message,'err');}}],
      ];
      const items=[];for(const v of raw){if(v===null){if(items.length&&items[items.length-1]!==null)items.push(null);}else if(v)items.push(v);}
      if(items[items.length-1]===null)items.pop();
      const el=document.createElement('div');el.className='tk-pop';
      el.innerHTML=items.map((it,k)=>it?`<button data-k="${k}"><i data-lucide="${it[1]}"></i>${esc(it[0])}</button>`:'<hr>').join('').replace(/(<hr>)+$/,'');
      document.body.appendChild(el);PF.icons();
      const r=anchor.getBoundingClientRect();el.style.left=Math.max(8,r.right-el.offsetWidth)+'px';el.style.top=(r.bottom+el.offsetHeight+8>innerHeight?r.top-el.offsetHeight-4:r.bottom+4)+'px';
      el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{el.remove();items[+b.dataset.k][2]();});
      setTimeout(()=>{const off=e=>{if(!el.contains(e.target)){el.remove();document.removeEventListener('mousedown',off);}};document.addEventListener('mousedown',off);},0);
    }
    const t0=()=>T();
    // Mídias: todas as artes de todos os posts (e as versões anteriores).
    function midias(p){
      const byPost=Object.fromEntries(D.posts.map(x=>[x.id,x.title]));
      p.innerHTML=D.versions.length?`<div class="tk-refs">${D.versions.map(v=>`<div class="tk-ref" style="width:150px">${v.kind==='video'?`<video src="${esc(v.url)}" muted style="height:110px"></video>`:`<img src="${esc(v.url)}" alt="" style="height:110px">`}
          <a href="${esc(v.url)}" target="_blank" rel="noopener" title="${esc(byPost[v.post_id]||'')}">${esc(byPost[v.post_id]||'Post')} · v${v.version}</a></div>`).join('')}</div>
        <p class="muted tiny" style="margin-top:10px">Para anexar ou trocar a arte, abra o post na aba Posts → Criação.</p>`
        :'<div class="empty"><i data-lucide="image"></i><div>Nenhuma arte anexada ainda.<br><span class="tiny">O Design anexa a arte dentro de cada post (aba Posts → Criação).</span></div></div>';
    }
    function comentarios(p){
      const names=ps.map(x=>x.name);
      const fmt=b=>esc(b).replace(new RegExp('@('+names.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','g'),'<span class="mention">@$1</span>');
      p.innerHTML=`${D.comments.map(c=>`<div class="tk-com"><b>${esc(c.author_name)}</b> <small>${new Date(c.created_at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small><div style="white-space:pre-wrap">${names.length?fmt(c.body):esc(c.body)}</div></div>`).join('')||'<p class="muted small">Nenhum comentário. Os comentários são internos: o cliente nunca vê.</p>'}
        <textarea class="input" id="cmt" placeholder="Escreva um comentário interno… use @ para mencionar alguém" style="min-height:70px"></textarea>
        <div class="tk-ments" id="ments"></div>
        <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn btn-primary btn-sm" id="cmtGo">Comentar</button></div>`;
      const ta=p.querySelector('#cmt'),box=p.querySelector('#ments');
      ta.oninput=()=>{const m2=ta.value.slice(0,ta.selectionStart).match(/@([\p{L} ]{0,20})$/u);
        box.innerHTML=m2?ps.filter(x=>x.name.toLowerCase().startsWith(m2[1].toLowerCase())).slice(0,6).map(x=>`<button type="button" data-n="${esc(x.name)}">@${esc(x.name)}</button>`).join(''):'';
        box.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{const pos=ta.selectionStart,before=ta.value.slice(0,pos).replace(/@([\p{L} ]{0,20})$/u,'@'+b.dataset.n+' ');ta.value=before+ta.value.slice(pos);box.innerHTML='';ta.focus();});};
      p.querySelector('#cmtGo').onclick=async()=>{if(!ta.value.trim())return;await act({action:'comment',body:ta.value},'Comentário enviado.');};
    }
    async function approveManual(){
      const note=await PF.prompt('Aprovar sem o link do cliente. Quer registrar como foi combinado? (opcional)',{title:'Aprovar manualmente',value:'',ok:'Aprovar'});
      if(note===null||note===undefined)return;
      await act({action:'approve_manual',reason:note},'Aprovada. Agora é só agendar a publicação.');
    }
    function historico(p){
      p.innerHTML=D.history.map(h=>`<div class="li" style="align-items:flex-start"><span class="ico sm c-${h.action==='ajuste'||h.action==='cliente_ajustes'?'pink':h.action==='aprovada'?'green':'gray'}"><i data-lucide="${h.action==='ajuste'||h.action==='cliente_ajustes'?'rotate-ccw':h.action==='versao'?'image':h.action==='aprovada'?'check':'arrow-right'}"></i></span>
        <div class="t"><b style="white-space:normal">${ACT[h.action]||h.action}${h.to_stage&&h.action!=='versao'?' → '+((STAGES.find(s=>s[0]===h.to_stage)||['',h.to_stage])[1]):''}${h.to_user?' ('+esc(h.to_user)+')':''}</b>
        <span>${esc(h.by_name)} · ${new Date(h.created_at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}</span>${h.reason?`<div class="small" style="margin-top:3px;color:var(--soft)">${esc(h.reason)}</div>`:''}</div></div>`).join('');
    }
    // Rodapé: etapa atual com ‹ voltar e › avançar (como no eKyte). Clicar no nome da etapa mostra todas as etapas.
    function footer(f){
      const c=C(),t=T(),b=(id2,label,cls='btn-ghost',icon='')=>`<button class="btn ${cls}" id="${id2}">${icon?`<i data-lucide="${icon}"></i>`:''}${label}</button>`;
      const vid=String(t.category).startsWith('video');
      const order=STAGES.filter(x=>x[0]!=='video'||vid),i=order.findIndex(x=>x[0]===t.stage);
      const prev=order[i-1],next=order[i+1];
      const canNext={gestao:c.sendCopy,copy:c.sendRevCopy,rev_copy:vid?c.sendVideo:c.sendDesign,video:c.sendDesign,design:c.sendReview,revisao:c.share,cliente:c.approveManual}[t.stage];
      const canPrev=i>0&&(c.editBase||c.adjust||c.approveManual||{copy:c.sendRevCopy,rev_copy:c.sendDesign,video:c.sendDesign,design:c.sendReview,cliente:c.clientResult}[t.stage]);
      const nextLabel=t.stage==='revisao'?'Enviar os posts para o cliente':t.stage==='cliente'?'Aprovar sem esperar o cliente':next?'Avançar para '+next[1]:'';
      const fd=d=>d?d.split('-').reverse().join('/'):'—',late=t.due_date&&t.due_date<new Date().toISOString().slice(0,10)&&t.stage!=='aprovada';
      f.innerHTML=`<div class="tk-nav">
          <button class="tk-arrow" id="tkPrev" ${canPrev?'':'disabled'} title="${prev?'Voltar para '+prev[1]:''}"><i data-lucide="chevron-left"></i></button>
          <button class="tk-stage" id="tkStage" title="Ver todas as etapas">${t.assignee_name?PF.avatar(t.assignee_name):'<span class="avatar" style="opacity:.4">?</span>'}
            <span><small>Etapa ${i+1} de ${order.length}${t.assignee_name?' · '+esc(t.assignee_name.split(' ')[0]):''}</small><b>${esc(order[i]?order[i][1]:t.stage)}</b></span><i data-lucide="chevron-up" style="width:14px"></i></button>
          <button class="tk-arrow" id="tkNext" ${canNext&&next?'':'disabled'} title="${esc(nextLabel)}"><i data-lucide="chevron-right"></i></button>
          <span class="tk-due"><small>Executar até</small><b style="color:${late?'var(--pink)':'inherit'}">${fd(t.due_date)}</b></span>
          ${t.publish_date?`<span class="tk-due"><small>Publicação prevista</small><b>${fd(t.publish_date)}</b></span>`:''}
        </div>
        ${[c.delete&&b('tkDel','Apagar','btn-ghost','trash-2'),
          (c.editBase||c.editCopy)&&b('tkSave','Salvar','btn-ghost','save'),
          c.clientResult&&b('tkRes','Registrar retorno do cliente','btn-ghost','message-square'),
          t.stage==='revisao'&&c.approveManual&&b('tkManual','Aprovar sem o cliente','btn-ghost','badge-check'),
          t.stage==='aprovada'&&!['campanha','video_campanha'].includes(t.category)&&tab!=='posts'&&b('tkPub','Publicar os posts','btn-primary','calendar-clock')].filter(Boolean).join('')}`;
      const on=(i2,fn)=>{const e=f.querySelector('#'+i2);if(e)e.onclick=fn;};
      on('tkSave',()=>save());on('tkManual',approveManual);
      on('tkPub',async()=>{if(dirty&&!await save(true))return;tab='posts';sessionStorage.setItem('pf-tk-tab',tab);draw();});
      const send=async(to,label)=>{if(!await save(true))return;
        const ppl=ps;const m2=PF.modal(`<div class="modal-head"><h3>Avançar para ${label}</h3><button class="icon-btn" data-close><i data-lucide="x"></i></button></div>
          <form class="stack" id="f"><label class="field"><span>Quem recebe</span><select class="select-in" name="assignee_id"><option value="">Sugestão automática (equipe do cliente)</option>${ppl.map(x=>`<option value="${x.id}">${esc(x.name)}${x.role?' · '+esc(x.role):''}</option>`).join('')}</select></label>
          <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary">Avançar</button></div></form>`);
        m2.el.querySelector('#f').onsubmit=async e=>{e.preventDefault();const ok=await act({action:'send',to,assignee_id:e.target.elements.assignee_id.value},`Tarefa enviada para ${label}.`);if(ok)m2.close();};};
      const shareClient=async()=>{if(!await save(true))return;
        const ok=D.posts.filter(x=>x.versions&&!['aprovado','cancelado'].includes(x.approval));
        if(!ok.length)return PF.toast('Nenhum post com arte para enviar (ou todos já aprovados).','err');
        enviarPosts(pickPosts.size?ok.filter(x=>pickPosts.has(x.id)):ok);};
      const avancar=()=>{if(!next||!canNext)return;
        if(t.stage==='revisao')return shareClient();
        if(t.stage==='cliente')return approveManual();
        send(next[0],next[1]);};
      // Voltar: escolhe a etapa (a anterior já vem marcada), quem recebe e o motivo.
      const voltar=(alvo)=>{if(!canPrev)return;
        const antes=order.slice(0,i);alvo=alvo||prev[0];
        const m2=PF.modal(`<div class="modal-head"><h3>Voltar etapa</h3><button class="icon-btn" data-close><i data-lucide="x"></i></button></div>
          <form class="stack" id="f"><label class="field"><span>Voltar para</span><select class="select-in" name="to">${antes.map(([k,l])=>`<option value="${k}" ${k===alvo?'selected':''}>${l}</option>`).join('')}</select></label>
          <label class="field"><span>Quem recebe</span><select class="select-in" name="assignee_id"><option value="">Sugestão automática (equipe do cliente)</option>${ps.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Motivo (obrigatório)</span><textarea class="input" name="reason" required minlength="3" placeholder="Ex.: ajustar o texto da arte do post 2"></textarea></label>
          <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary">Voltar etapa</button></div></form>`);
        m2.el.querySelector('#f').onsubmit=async e=>{e.preventDefault();const el=e.target.elements;
          if(await act({action:'back',to:el.to.value,assignee_id:el.assignee_id.value,reason:el.reason.value},'Tarefa voltou de etapa.'))m2.close();};};
      on('tkNext',avancar);on('tkPrev',()=>voltar());
      on('tkStage',e=>{
        document.querySelectorAll('.tk-pop').forEach(x=>x.remove());
        const el=document.createElement('div');el.className='tk-pop';
        el.innerHTML=order.map(([k,l],j)=>`<button data-j="${j}" ${j===i?'style="color:#fff;font-weight:700"':''}><i data-lucide="${j<i?'circle-check':j===i?'circle-dot':'circle'}" style="color:${j<i?'var(--green)':j===i?'var(--orange)':'var(--muted)'}"></i>${l}${j===i-1&&canPrev?' <span class="muted tiny">· voltar</span>':j===i+1&&canNext?' <span class="muted tiny">· avançar</span>':''}</button>`).join('');
        document.body.appendChild(el);PF.icons();
        const r=e.currentTarget.getBoundingClientRect();el.style.left=r.left+'px';el.style.top=Math.max(8,r.top-el.offsetHeight-6)+'px';
        el.querySelectorAll('[data-j]').forEach(x=>x.onclick=()=>{el.remove();const j=+x.dataset.j;if(j<i)voltar(order[j][0]);else if(j===i+1)avancar();else if(j>i+1)PF.toast('Avance uma etapa por vez.','err');});
        setTimeout(()=>{const off=ev=>{if(!el.contains(ev.target)){el.remove();document.removeEventListener('mousedown',off);}};document.addEventListener('mousedown',off);},0);
      });
      on('tkDel',async()=>{if(!await PF.confirm('Apagar esta tarefa?'))return;try{await PF.api('/api/tasks',{method:'DELETE',body:{id}});PF.toast('Tarefa apagada.','ok');onChange&&onChange();m.close();}catch(e){PF.toast(e.message,'err');}});
      on('tkRes',()=>{const m2=PF.modal(`<div class="modal-head"><h3>Retorno do cliente</h3><button class="icon-btn" data-close><i data-lucide="x"></i></button></div>
          <form class="stack" id="f"><p class="muted small">Use quando o cliente respondeu por fora do link (WhatsApp, ligação).</p>
          <label class="field"><span>O que o cliente disse</span><textarea class="input" name="feedback"></textarea></label>
          <div class="modal-foot"><button type="button" class="btn btn-ghost" data-r="reprovada">Reprovou</button><button type="button" class="btn btn-ghost" data-r="ajustes">Pediu ajustes</button><button type="button" class="btn btn-primary" data-r="aprovada">Aprovou</button></div></form>`);
        m2.el.querySelectorAll('[data-r]').forEach(x=>x.onclick=async()=>{if(await act({action:'client_result',result:x.dataset.r,feedback:m2.el.querySelector('[name=feedback]').value},'Retorno registrado.'))m2.close();});});
    }
    load();
  }

  // ---------- nova tarefa (Gestão) ----------
  // Com um MODELO de tarefa (Cadastros → Modelos de tarefa), os posts do mês já nascem criados: quantidade × semanas do mês.
  async function nova({client_id,meeting_id,meetings=[],line='',onDone}={}){
    const LINES={gestao:['social','video_organico'],trafego:['campanha','video_campanha'],projeto:['projeto']};
    const cats=Object.entries(CAT).filter(([k])=>!line||(LINES[line]||[]).includes(k));
    const [ps,T]=await Promise.all([getPeople().catch(()=>[]),PF.api('/api/modelos').catch(()=>({templates:[]}))]);
    const tpls=T.templates.filter(x=>cats.some(([k])=>k===x.category));
    const nextMonth=(()=>{const d=new Date();d.setMonth(d.getMonth()+1,1);return d.toISOString().slice(0,7);})();
    const FMTS={feed:'Feed',carrossel_feed:'Carrossel feed',stories:'Story',carrossel_story:'Carrossel story',reels:'Reels',banner:'Banner',arte_grafica:'Arte gráfica',banner_site:'Banner de site'};
    let tpl=tpls[0]||null,items=tpl?tpl.items.map(x=>({...x})):[],weeks=null,month=nextMonth,prev=null,titled=false;
    const m=PF.modal(`<div class="modal-head"><div><h3>Nova tarefa</h3><p class="muted small">Fica no Briefing até você avançar para o Copy (seta › no rodapé).</p></div><button class="icon-btn" data-close><i data-lucide="x"></i></button></div>
      <form class="stack" id="f">
        <div class="grid g2"><label class="field"><span>Modelo de tarefa</span><select class="select-in" name="template_id"><option value="">— sem modelo (1 post) —</option>${tpls.map(x=>`<option value="${x.id}" ${tpl&&x.id===tpl.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
          <label class="field" id="fMes"><span>Mês do planejamento</span><input class="input" type="month" name="month" value="${month}"></label></div>
        <div id="tplBox"></div>
        <label class="field"><span>Título *</span><input class="input" name="title" required minlength="3" placeholder="Ex.: Planejamento mensal - Dezembro"></label>
        <label class="field"><span>Descrição *</span><textarea class="input" name="description" placeholder="O que é a tarefa (tema do mês, campanha…)"></textarea></label>
        <label class="field"><span>Direcionamento estratégico</span><textarea class="input" name="strategy" placeholder="Objetivo, público, tom de voz, referências da reunião…"></textarea></label>
        <div class="grid g3"><label class="field"><span>Responsável</span><select class="select-in" name="responsible_id">${ps.map(x=>`<option value="${x.id}" ${x.id===PF.user.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Prazo *</span><input class="input" type="date" name="due_date" required></label>
          <label class="field"><span>Categoria</span><select class="select-in" name="category">${cats.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
          <label class="field" id="fFmt"><span>Formato</span><select class="select-in" name="format">${Object.entries(FMT).map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>
          <label class="field"><span>Canais</span><select class="select-in" name="channels">${Object.entries(CH).map(([k,l])=>`<option value="${k}" ${k==='ambos'?'selected':''}>${l}</option>`).join('')}</select></label>
          <label class="field"><span>Reunião (opcional)</span><select class="select-in" name="meeting_id"><option value="">—</option>${meetings.map(x=>`<option value="${x.id}" ${x.id===meeting_id?'selected':''}>${esc(x.title)} · ${x.date.split('-').reverse().join('/')}</option>`).join('')}</select></label></div>
        <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="fGo">Salvar tarefa</button></div>
      </form>`,{side:true});
    m.el.style.width='min(720px,100%)';
    const F=m.el.querySelector('#f'),box=m.el.querySelector('#tplBox');
    const fd=d=>d.slice(8,10)+'/'+d.slice(5,7);
    async function preview(){
      F.elements.month.closest('.field').hidden=!tpl;m.el.querySelector('#fFmt').hidden=!!tpl;
      if(!tpl){box.innerHTML='';prev=null;m.el.querySelector('#fGo').textContent='Salvar tarefa';return;}
      try{prev=await PF.api('/api/modelos?mes='+month+(weeks?'&weeks='+weeks:'')+'&items='+encodeURIComponent(JSON.stringify(items))+'&title='+encodeURIComponent(tpl.title||''));}catch(e){box.innerHTML=`<div class="tk-alert adj">${esc(e.message)}</div>`;return;}
      weeks=prev.weeks;
      if(!titled||!F.elements.title.value){F.elements.title.value=prev.title||'';titled=false;}
      if(!F.elements.description.value&&tpl.description)F.elements.description.value=tpl.description;
      F.elements.category.value=tpl.category;
      const porSemana=Array.from({length:prev.weeks},(_,k)=>prev.posts.filter(x=>x.week===k+1));
      box.innerHTML=`<div class="card flat" style="padding:14px">
        <div class="row between wrap" style="gap:8px"><b>${PF.monthLabel(new Date(+month.slice(0,4),+month.slice(5)-1,1))}</b>
          <span class="row" style="gap:6px"><span class="muted small">Semanas</span><button type="button" class="icon-btn" data-w="-1" aria-label="Menos uma semana"><i data-lucide="minus"></i></button><b>${prev.weeks}</b><button type="button" class="icon-btn" data-w="1" aria-label="Mais uma semana"><i data-lucide="plus"></i></button>
          ${prev.weeks!==prev.defaultWeeks?`<button type="button" class="link tiny" data-w="0">voltar para ${prev.defaultWeeks}</button>`:''}</span></div>
        <p class="muted tiny" style="margin:4px 0 10px">Semanas contadas pelas segundas-feiras do mês. Ajuste se este mês for diferente.</p>
        ${items.map((it,k)=>`<div class="row wrap" style="gap:8px;margin-bottom:6px"><input class="input" data-il="${k}" value="${esc(it.label)}" style="width:110px">
          <select class="select-in" data-if="${k}" style="width:150px">${Object.entries(FMTS).map(([f,l])=>`<option value="${f}" ${f===it.format?'selected':''}>${l}</option>`).join('')}</select>
          <input class="input" type="number" min="0" max="31" data-iq="${k}" value="${it.qty}" style="width:70px">
          <select class="select-in" data-iw="${k}" style="width:130px"><option value="semana" ${it.freq==='semana'?'selected':''}>por semana</option><option value="mes" ${it.freq==='mes'?'selected':''}>no mês</option></select>
          <b class="small">= ${it.freq==='semana'?it.qty*prev.weeks:it.qty}</b></div>`).join('')}
        <button type="button" class="link small" id="iAdd">+ outro tipo de post</button>
        <div class="row wrap" style="gap:6px;margin-top:12px">${porSemana.map((w,k)=>`<div class="card flat" style="padding:8px 10px;flex:1;min-width:110px"><b class="tiny">Semana ${k+1}</b>${w.map(x=>`<div class="tiny muted">${fd(x.publish_at)} · ${esc(x.title)}</div>`).join('')||'<div class="tiny muted">—</div>'}</div>`).join('')}</div>
        <p class="small" style="margin-top:10px"><b>${prev.posts.length} posts</b> vão ser criados nesta tarefa. Depois é só preencher cada um (e criar mais, se precisar).</p></div>`;
      PF.icons();
      m.el.querySelector('#fGo').textContent=`Criar tarefa com ${prev.posts.length} posts`;
      box.querySelectorAll('[data-w]').forEach(x=>x.onclick=()=>{const n=+x.dataset.w;weeks=n?Math.max(1,Math.min(6,prev.weeks+n)):prev.defaultWeeks;preview();});
      const upd=(sel,fn)=>box.querySelectorAll(sel).forEach(x=>x.onchange=()=>{fn(items[+Object.values(x.dataset)[0]],x.value);preview();});
      upd('[data-il]',(it,v)=>it.label=v.trim()||'Post');upd('[data-if]',(it,v)=>it.format=v);upd('[data-iq]',(it,v)=>it.qty=Math.max(0,Math.min(31,+v||0)));upd('[data-iw]',(it,v)=>it.freq=v);
      box.querySelector('#iAdd').onclick=()=>{items.push({label:'Story',format:'stories',qty:1,freq:'semana'});preview();};
    }
    F.elements.title.oninput=()=>{titled=true;};
    F.elements.template_id.onchange=()=>{tpl=tpls.find(x=>x.id===F.elements.template_id.value)||null;items=tpl?tpl.items.map(x=>({...x})):[];weeks=null;titled=false;F.elements.title.value='';F.elements.description.value='';preview();};
    F.elements.month.onchange=()=>{if(/^\d{4}-\d{2}$/.test(F.elements.month.value)){month=F.elements.month.value;weeks=null;preview();}};
    preview();
    F.onsubmit=async e=>{e.preventDefault();
      const body=Object.fromEntries(new FormData(F));if(!body.description.trim())return PF.toast('Escreva a descrição.','err');
      if(tpl){if(!prev||!prev.posts.length)return PF.toast('O modelo não gerou nenhum post: confira as quantidades.','err');Object.assign(body,{month,weeks,items:items.filter(x=>x.qty>0)});}else delete body.month;
      try{const r=await PF.api('/api/tasks',{method:'POST',body:{client_id,line,...body}});m.close();PF.toast(tpl?`Tarefa criada com ${prev.posts.length} posts.`:'Tarefa salva no Briefing.','ok');onDone&&onDone(r.id);open(r.id,{onChange:onDone});}catch(x){PF.toast(x.message,'err');}};
  }
  PF.Tarefa={open,nova};
})();
