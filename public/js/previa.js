/* Prévia do post como aparece no Instagram / Facebook (feed, Reels e Stories).
   Usada na tela de aprovação do cliente e no painel da tarefa (atualiza enquanto o Copy escreve e o Design anexa a arte).
   PFPrevia.html(item,{net,profiles,client,key})   item: {format,category,paid,caption,art_text,media:{url,kind}}
   net: instagram | facebook | linkedin · format: feed | carrossel_feed | stories | carrossel_story | reels | banner | arte_grafica | banner_site
   PFPrevia.bind(root)                             liga o play dos vídeos e o "mais" da legenda
   O CSS base usa :where() (peso zero): cada página pode ajustar tamanhos com seletores simples (.pv-phone{...}). */
(function(){
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const I={
    heart:'<path d="M12 20.5s-7.5-4.6-9.6-9C.9 8 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.2 1.8-2 3.3-3.2 5.4-3.2 3.6 0 5.7 3.5 4.2 7-2.1 4.4-9.6 9-9.6 9z"/>',
    comment:'<path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.4-4.4a8.4 8.4 0 1 1 15.6-4.5z"/>',
    send:'<path d="M21.5 3 10 14.5M21.5 3l-7 18.5-4.5-7-7-4.5z"/>',
    save:'<path d="M6 3.5h12v17l-6-4.2-6 4.2z"/>',
    like:'<path d="M7.5 10.5v10h-4v-10zM7.5 10.5l3.8-7c1.4 0 2.4 1 2.4 2.4v3.6h5.3a2 2 0 0 1 2 2.3l-1.2 7a2 2 0 0 1-2 1.7H7.5"/>',
    share:'<path d="M14 5l7 7-7 7v-4c-6 0-9 2-11 5 1-6 4-10 11-11z"/>',
    play:'<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
  };
  const svg=k=>`<svg viewBox="0 0 24 24">${I[k]}</svg>`;
  if(!document.getElementById('pv-css')){const st=document.createElement('style');st.id='pv-css';st.textContent=`
    :where(.pv-phone){width:100%;max-width:380px;background:#fff;color:#111;border-radius:18px;overflow:hidden;box-shadow:0 10px 40px #0007;font-size:13.5px;font-family:inherit;text-align:left}
    :where(.pv-head){display:flex;align-items:center;gap:9px;padding:10px 12px}
    :where(.pv-who){flex:1;min-width:0;line-height:1.2}:where(.pv-who b){font-size:13.5px}:where(.pv-who small){display:block;color:#737373;font-size:11.5px}
    :where(.pv-av){width:34px;height:34px;border-radius:50%;flex:none;display:grid;place-items:center;font-weight:800;font-size:12px;color:#fff;background:#ff580b center/cover}
    :where(.pv-av.pv-ring){box-shadow:0 0 0 2px #fff,0 0 0 4px #e1306c}
    :where(.pv-media){background:#000;display:grid;place-items:center;width:100%;position:relative}
    :where(.pv-media.pv-feed){aspect-ratio:4/5}
    :where(.pv-media img,.pv-media video){width:100%;height:100%;object-fit:cover;display:block}
    :where(.pv-empty){position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:18px;text-align:center;color:#a3a3a3;font-size:12px;background:repeating-linear-gradient(135deg,#1c1c1f 0 12px,#202024 12px 24px)}
    :where(.pv-empty b){color:#fff;font-size:15px;line-height:1.3;white-space:pre-wrap;font-weight:800;text-transform:uppercase}
    :where(.pv-vid){cursor:pointer}
    :where(.pv-play){position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:64px;height:64px;border-radius:50%;border:0;background:#0008;color:#fff;display:grid;place-items:center;backdrop-filter:blur(4px);z-index:2;cursor:pointer}
    :where(.pv-play svg){width:28px;height:28px;margin-left:4px}
    :where(.pv-vid.pv-playing .pv-play){opacity:0;pointer-events:none}
    :where(.pv-actions){display:flex;align-items:center;gap:14px;padding:10px 12px 4px}
    :where(.pv-actions svg,.pv-side svg,.pv-bar svg){fill:none;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
    :where(.pv-actions svg){width:24px;height:24px;stroke:#111}
    :where(.pv-actions .pv-sp){margin-left:auto}
    :where(.pv-cap,.pv-fbtext){line-height:1.45;white-space:pre-wrap;word-break:break-word}
    :where(.pv-cap){padding:4px 12px 14px}
    :where(.pv-fbtext){padding:0 12px 10px}
    :where(.pv-more){color:#737373;border:0;background:none;padding:0;font:inherit;cursor:pointer}
    :where(.pv-tall){position:relative;width:100%;max-width:340px;aspect-ratio:9/16;border-radius:18px;overflow:hidden;background:#000;box-shadow:0 10px 40px #0007;font-family:inherit;text-align:left}
    :where(.pv-tall .pv-media){position:absolute;inset:0;height:100%}
    :where(.pv-top){position:absolute;left:0;right:0;top:0;padding:10px 12px;display:flex;align-items:center;gap:8px;color:#fff;background:linear-gradient(#0009,transparent);font-size:13px;pointer-events:none;z-index:1}
    :where(.pv-bars){position:absolute;top:6px;left:10px;right:10px;height:3px;border-radius:3px;background:#ffffff55;pointer-events:none;z-index:1}
    :where(.pv-bars span){display:block;width:40%;height:100%;border-radius:3px;background:#fff}
    :where(.pv-bot){position:absolute;left:0;right:46px;bottom:0;padding:14px 12px;color:#fff;font-size:13px;line-height:1.4;background:linear-gradient(transparent,#000a);white-space:pre-wrap;max-height:45%;overflow:hidden;pointer-events:none;z-index:1}
    :where(.pv-side){position:absolute;right:8px;bottom:70px;display:flex;flex-direction:column;gap:16px;pointer-events:none;z-index:1}
    :where(.pv-side svg){width:26px;height:26px;stroke:#fff}
    :where(.pv-bar){display:flex;justify-content:space-around;border-top:1px solid #e5e5e5;margin:0 12px;padding:8px 0;color:#65676b;font-weight:600;font-size:13px}
    :where(.pv-bar span){display:flex;align-items:center;gap:6px}:where(.pv-bar svg){width:18px;height:18px;stroke:#65676b}
    :where(.pv-media.pv-wide){aspect-ratio:16/6}
    :where(.pv-dots){display:flex;justify-content:center;gap:4px;padding:8px 0 0}
    :where(.pv-dots i){width:6px;height:6px;border-radius:50%;background:#c7c7c7}:where(.pv-dots i.on){background:#0095f6}
    :where(.pv-count){position:absolute;top:10px;right:10px;background:#000a;color:#fff;border-radius:99px;padding:2px 8px;font-size:11px;font-weight:700;z-index:1}
    :where(.pv-li){color:#666;font-size:12px;padding:6px 12px;border-bottom:1px solid #e5e5e5;margin:0 12px}
    :where(.pv-plain){padding:0}:where(.pv-plain .pv-lbl){padding:10px 12px;font-size:12px;color:#737373;font-weight:600}
  `;document.head.appendChild(st);}

  function perfil(net,profiles,client){
    const ps=profiles||{},p=ps[net]||ps[net==='instagram'?'facebook':'instagram']||{};
    const name=p.name||client||'';
    const user=p.username||String(name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9._]+/g,'');
    return {name,user,picture:p.picture||''};
  }
  const avatar=(p,ring)=>`<span class="pv-av ${ring?'pv-ring':''}" ${p.picture?`style="background-image:url('${esc(p.picture)}')"`:''}>${p.picture?'':esc(String(p.name).trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase())}</span>`;
  function midia(i,cls){
    if(!i.media||!i.media.url)return `<div class="pv-media ${cls}"><div class="pv-empty">${i.art_text?`<b>${esc(String(i.art_text).slice(0,160))}</b>`:''}<span>A arte aparece aqui quando o Design anexar</span></div></div>`;
    if(i.media.kind==='video')return `<div class="pv-media pv-vid ${cls}"><video src="${esc(i.media.url)}" playsinline loop preload="metadata"></video><button type="button" class="pv-play" aria-label="Tocar o vídeo">${svg('play')}</button></div>`;
    return `<div class="pv-media ${cls}"><img src="${esc(i.media.url)}" alt="Prévia do conteúdo"></div>`;
  }
  function legenda(text,k){
    const t=String(text||'');if(t.length<=140)return esc(t);
    return `<span data-pv-short="${k}">${esc(t.slice(0,125).replace(/[\s.,;:!?]+$/,''))}… <button type="button" class="pv-more" data-pv-more="${k}">mais</button></span><span data-pv-full="${k}" hidden>${esc(t)}</span>`;
  }
  function html(i,{net='instagram',profiles,client='',key='0'}={}){
    const p=perfil(net==='linkedin'?'facebook':net,profiles,client),cap=String(i.caption||'');
    const anuncio=i.paid!==undefined?!!i.paid:(i.category==='campanha'||i.category==='video_campanha');
    const f=i.format||'feed',carrossel=f==='carrossel_feed'||f==='carrossel_story';
    // Peças que não são post de rede (banner, arte impressa, banner de site): só a arte.
    if(['banner','arte_grafica','banner_site'].includes(f))return `<div class="pv-phone pv-plain">${midia(i,f==='banner_site'?'pv-wide':'pv-feed')}<div class="pv-lbl">${f==='banner_site'?'Banner de site':f==='banner'?'Banner':'Arte gráfica'}</div></div>`;
    if(f==='stories'||f==='carrossel_story'||f==='reels'){
      const story=f!=='reels';
      return `<div class="pv-tall">${midia(i,'')}
        ${story?(carrossel?'<div class="pv-bars" style="display:flex;gap:3px;background:none"><span style="flex:1;width:auto"></span><span style="flex:1;width:auto;background:#ffffff55"></span><span style="flex:1;width:auto;background:#ffffff55"></span></div>':'<div class="pv-bars"><span></span></div>'):''}
        <div class="pv-top" style="${story?'top:8px':''}">${avatar(p)}<b>${esc(net==='facebook'?p.name:p.user)}</b><span style="opacity:.8">${story?'agora':anuncio?'Patrocinado':'Reels'}</span></div>
        ${!story?`<div class="pv-side">${svg('heart')}${svg('comment')}${svg('send')}</div><div class="pv-bot"><b>${esc(p.user)}</b> ${esc(cap.slice(0,160))}${cap.length>160?'…':''}</div>`:''}
      </div>`;
    }
    const media=carrossel?`<div style="position:relative">${midia(i,'pv-feed')}<span class="pv-count">1/3</span></div>`:midia(i,'pv-feed');
    if(net==='linkedin')return `<div class="pv-phone">
      <div class="pv-head">${avatar(p)}<div class="pv-who"><b>${esc(p.name)}</b><small>${anuncio?'Promovido':'Seguidores · agora'}</small></div><span style="color:#666;font-weight:800">···</span></div>
      ${cap?`<div class="pv-fbtext">${legenda(cap,key)}</div>`:''}
      ${media}
      <div class="pv-bar"><span>${svg('like')}Gostei</span><span>${svg('comment')}Comentar</span><span>${svg('share')}Compartilhar</span></div></div>`;
    if(net==='facebook')return `<div class="pv-phone">
      <div class="pv-head">${avatar(p)}<div class="pv-who"><b>${esc(p.name)}</b><small>${anuncio?'Patrocinado':'Agora · Público'}</small></div><span style="color:#65676b;font-weight:800">···</span></div>
      ${cap?`<div class="pv-fbtext">${legenda(cap,key)}</div>`:''}
      ${media}
      <div class="pv-bar"><span>${svg('like')}Curtir</span><span>${svg('comment')}Comentar</span><span>${svg('share')}Compartilhar</span></div></div>`;
    return `<div class="pv-phone">
      <div class="pv-head">${avatar(p,true)}<div class="pv-who"><b>${esc(p.user)}</b>${anuncio?'<small>Patrocinado</small>':''}</div><span style="font-weight:800">···</span></div>
      ${media}
      ${carrossel?'<div class="pv-dots"><i class="on"></i><i></i><i></i></div>':''}
      <div class="pv-actions">${svg('heart')}${svg('comment')}${svg('send')}<span class="pv-sp">${svg('save')}</span></div>
      ${cap?`<div class="pv-cap"><b>${esc(p.user)}</b> ${legenda(cap,key)}</div>`:'<div style="height:10px"></div>'}</div>`;
  }
  function bind(root){
    root.querySelectorAll('.pv-vid').forEach(box=>{const v=box.querySelector('video');
      box.onclick=()=>{v.paused?v.play():v.pause();};
      v.onplay=()=>box.classList.add('pv-playing');v.onpause=()=>box.classList.remove('pv-playing');});
    root.querySelectorAll('[data-pv-more]').forEach(b=>b.onclick=e=>{e.stopPropagation();const k=b.dataset.pvMore;
      root.querySelector(`[data-pv-short="${k}"]`).hidden=true;root.querySelector(`[data-pv-full="${k}"]`).hidden=false;});
  }
  window.PFPrevia={html,bind};
})();
