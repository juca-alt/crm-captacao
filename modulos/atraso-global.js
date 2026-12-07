/* ═══ ATRASO-GLOBAL-V1 (07/12/2026) — Lista de Atraso refeita no formato do Global CRM ═══════════════════════════
   Palavra dele (dois prints lado a lado, a nossa ficha × a Lista de Atraso do Global): "refazer módulo Lista de
   Atraso com inspiração no Global, como fizemos na Cotação".

   O QUE MUDA É SÓ A TELA. Os números, os filtros e a ficha são os mesmos de antes:
     · KPIs      → atV2Kpis / a mesma conta da viewLpAtrasos (sumidas fora do prêmio em risco)
     · linhas    → atFiltrados()  (a MESMA lista que o ⬇︎ Exportar baixa — uma verdade só)
     · filtros   → FAT (q, qcampo, lp, status, faixa, lente, mudo, ord) — o Início continua chegando com FAT.lente='crit'
     · abrir     → atAbrir() (a ficha de sempre: mensagem pronta, status, bola, protocolo…)
   Nenhuma tabela nova, nenhum campo novo, nada grava diferente.

   DESENHO (do Global): título + selo "Importado há N dias" · 4 cartões-número que filtram · abas Em atraso /
   Resolvidos · barra de filtros (busca, Situação, Dias, Mais filtros) · Agrupar por pagador · tabela Nome (avatar,
   "+N apólices", persistência, adotada) · Prêmio · Dias (pílula) · Venc. · Comentário · Telefone · Retorno · Status.
   No celular a tabela vira cartões (um por apólice), com o WhatsApp num botão de 44px.

   O vendas.html só carrega este arquivo e, na viewLpAtrasos, entrega a tela pra cá atrás de novoOn('atraso-global').
   A tela antiga continua inteira pra quem não tem a chave. */
(function(){
'use strict';
const W=window;
const DOB_K='crmlp_la_dobra';
let ABA='atraso', AGRUPAR=false, INV=false;
let DOB={}; try{ DOB=JSON.parse(localStorage.getItem(DOB_K)||'{}')||{}; }catch(_){ DOB={}; }
function dobra(k){ return (typeof dobraAberta==='function') ? dobraAberta(k,DOB) : !!DOB[k]; }
W.laDobra=function(k,el){ DOB[k]=!!el.open; try{ localStorage.setItem(DOB_K,JSON.stringify(DOB)); }catch(_){} };

/* ── peças puras (os autotestes batem aqui) ── */
function laIniciais(nome){ const p=String(nome||'').trim().split(/\s+/).filter(Boolean); if(!p.length) return '—';
  return (p[0][0]+(p.length>1?p[p.length-1][0]:'')).toUpperCase(); }
function laCor(nome){ let h=0; const s=String(nome||''); for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))%360; return 'hsl('+h+',45%,42%)'; }
function laDiasCls(d){ return d>=50?'la-d-crit':d>=30?'la-d-alto':d>=15?'la-d-med':'la-d-leve'; }
/* "Importado hoje / ontem / há N dias"; velho = passou de 3 dias corridos (o relatório sai todo dia útil) */
function laImportado(iso,hoje){ if(!iso) return {txt:'Sem relatório importado',velho:true};
  const d=atParseISO(String(iso).slice(0,10)); if(!d) return {txt:'Sem relatório importado',velho:true};
  const n=Math.max(0,Math.round(((hoje||atHojeLocal())-d)/864e5));
  const txt='Importado '+(n===0?'hoje':n===1?'ontem':n<31?'há '+n+' dias':n<60?'há cerca de 1 mês':'há '+Math.floor(n/30)+' meses');
  return {txt, velho:n>3, dias:n}; }
/* quem paga: o responsável quando existe, senão o segurado — é por ele que as apólices se juntam */
function laPagador(r){ return normKey((r&&(r.resp_pagto||r.segurado))||''); }
function laContagem(lista){ const m={}; (lista||[]).forEach(r=>{ const k=laPagador(r); if(k) m[k]=(m[k]||0)+1; }); return m; }
/* Agrupar: junta as apólices do mesmo pagador, grupo mais atrasado primeiro; dentro do grupo, mais atrasada primeiro */
function laAgrupar(rows,hoje){ const g={}, ordem=[]; const dias=r=>atDiasAtraso(r.vencido_em,hoje)||0;
  rows.forEach(r=>{ const k=laPagador(r)||('ap:'+r.apolice); if(!g[k]){ g[k]={k,nome:atTitleC(r.resp_pagto||r.segurado||''),itens:[],max:0,v:0}; ordem.push(g[k]); }
    g[k].itens.push(r); g[k].max=Math.max(g[k].max,dias(r)); g[k].v+=Number(r.premio)||0; });
  ordem.forEach(x=>x.itens.sort((a,b)=>dias(b)-dias(a)));
  return ordem.sort((a,b)=>b.max-a.max); }

/* ── estado da tela ── */
W.laSet=function(k,v){ FAT[k]=v; viewLpAtrasos(); };
W.laTog=function(k,v){ FAT[k]=(FAT[k]===v)?'':v; viewLpAtrasos(); };
W.laTudo=function(){ FAT.lente=''; FAT.faixa=''; FAT.status=''; FAT.mudo=false; viewLpAtrasos(); };
W.laCrit=function(){ const on=FAT.faixa==='50'||FAT.lente==='crit'; FAT.faixa=on?'':'50'; if(FAT.lente==='crit') FAT.lente=''; viewLpAtrasos(); };
W.laAba=function(a){ ABA=a; viewLpAtrasos(); };
W.laAgr=function(){ AGRUPAR=!AGRUPAR; viewLpAtrasos(); };
W.laOrd=function(o){ if((FAT.ord||'')===o) INV=!INV; else { FAT.ord=o; INV=false; } viewLpAtrasos(); };
W.laBusca=function(v){ FAT.q=v; viewLpAtrasos(); atFocus('la-q'); };
W.laSoDele=function(ev,nome){ if(ev) ev.stopPropagation(); FAT.q=nome; FAT.qcampo='resp'; viewLpAtrasos(); };

/* ── pedaços de linha ── */
function selPersist(dv,janela){ if(dv.persist===true) return '<span class="la-sub la-sub-az" title="Emitida há até '+janela+' meses: conta na persistência">● Em persistência</span>';
  if(dv.persist===false) return '<span class="la-sub">✓ Fora da persistência</span>'; return ''; }
function nomeHtml(r,dv,ctx,cont,curto){ const nome=atTitleC(r.segurado)||('Apólice '+r.apolice), pag=laPagador(r), n=(cont[pag]||1)-1;
  const resp=r.resp_pagto&&normKey(r.resp_pagto)!==normKey(r.segurado);
  return `<div class="la-nome"><span class="la-av" style="background:${laCor(nome)}" aria-hidden="true">${esc(laIniciais(nome))}</span>
    <div class="la-nome-t"><div class="la-nome-l"><b>${esc(nome)}</b>${boMudo(r)?' <span title="caso mudo: sem status ou sem próxima ação">🔇</span>':''}${n>0?` <button class="la-mais" onclick="laSoDele(event,'${esc(jsq(atTitleC(r.resp_pagto||r.segurado||'')))}')" title="Ver só as apólices deste pagador">+${n} ${n===1?'apólice':'apólices'}</button>`:''}</div>
      <div class="la-meta">Apólice ${esc(r.apolice)} · ${esc(r.lp_servico||'—')}${r.forma_pagto&&!curto?' · '+esc(r.forma_pagto):''}</div>
      ${resp?`<div class="la-meta">paga: ${esc(atTitleC(r.resp_pagto))}</div>`:''}
      <div class="la-selos">${selPersist(dv,ctx.janela)}${dv.adotada?`<span class="la-adot" title="Vendida por ${esc(dv.adotada)}; hoje na carteira de ${esc(r.lp_servico||'—')}">Adotada · ${esc(dv.adotada)}</span>`:''}</div>
    </div></div>`; }
function diasHtml(d,dv){ return `<span class="la-dias ${laDiasCls(d)}">${d>=50?'⚠ ':''}${d}</span>${dv.critica?`<div class="la-canc">${atV2CancelaTxt(dv.cancelaEm)}</div>`:''}`; }
function comentHtml(r,dv){ const p=[];
  if(r.tratativa) p.push(`<div class="la-clamp">${esc(r.tratativa)}</div>`);
  if(r.proxima_acao) p.push(`<div class="la-meta">→ ${esc(r.proxima_acao)}${r.proxima_acao_prazo?' · '+atFmtBR(r.proxima_acao_prazo):''}</div>`);
  if(r.prox_contato) p.push(`<div class="la-meta${dv.hojeContato?' la-hoje':''}">📅 ${dv.hojeContato?'contato hoje':atFmtBR(r.prox_contato)}</div>`);
  return p.join('')||'<span class="la-vazio">—</span>'; }
function retornoHtml(r){ const mv=atV2Motivo(r);
  if(mv) return `<div class="la-clamp" title="${esc((mv.instrucao?mv.instrucao+' · ':'')+(r.motivo_recusa||''))}">${esc(mv.rotulo)}</div>${mv.classe?`<span class="badge ${AT_CLASSE_COR[mv.classe]||'b-cinza'} la-bdg">${AT_CLASSE_ROT[mv.classe]||mv.classe}</span>`:''}`;
  const t=atMotivoUltimo(r.motivo_recusa); return t?`<div class="la-clamp" title="${esc(r.motivo_recusa||'')}">${esc(t)}</div>`:'<span class="la-vazio">—</span>'; }
function statusHtml(r,hoje){ const st=atDerivarStatus(r,hoje); const tr=r.autorizacao_contato;
  return `<span class="badge ${atStatusCor(st)}">${esc(st)}</span>${tr==='nao_contatar'?'<div><span class="badge b-verm la-bdg">🚫 Não contatar</span></div>':tr==='gustavo_trata'?'<div><span class="badge b-amarelo la-bdg">Gustavo trata</span></div>':tr==='lm_pode'?'<div><span class="badge b-verde la-bdg">LM pode</span></div>':''}
    <div class="la-meta">${r.ultima_acao_em?atFmtBR(r.ultima_acao_em):''}${r.bola_com?(r.ultima_acao_em?' · ':'')+'bola: '+esc(boRot(BOLA_OPTS,r.bola_com)):''}</div>`; }
function telHtml(r,grande){ const wa=atV2WaUrl(r); if(!r.celular) return '<span class="la-vazio">—</span>';
  if(!wa) return esc(r.celular);
  return `<a class="${grande?'btn btn-s la-wa-g':'la-wa'}" href="${wa}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Abrir o WhatsApp">${grande?'💬 WhatsApp':'<span aria-hidden="true">📞</span> '+esc(r.celular)}</a>`; }

function linha(r,ctx,hoje,cont){ const d=atDiasAtraso(r.vencido_em,hoje)||0, dv=atV2Der(r,ctx), id=esc(jsq(r.id||r.apolice));
  return `<tr onclick="atAbrir('${id}')">
    <td>${nomeHtml(r,dv,ctx,cont)}</td>
    <td class="la-num"><b>${r.premio!=null?brl(r.premio):'—'}</b></td>
    <td class="la-c">${diasHtml(d,dv)}</td>
    <td class="la-nw">${atFmtBR(r.vencido_em)}</td>
    <td class="la-txt">${comentHtml(r,dv)}</td>
    <td class="la-nw">${telHtml(r)}</td>
    <td class="la-txt">${retornoHtml(r)}</td>
    <td>${statusHtml(r,hoje)}</td></tr>`; }
function cartao(r,ctx,hoje,cont){ const d=atDiasAtraso(r.vencido_em,hoje)||0, dv=atV2Der(r,ctx), id=esc(jsq(r.id||r.apolice));
  return `<div class="la-card" onclick="atAbrir('${id}')">
    <div class="la-card-t">${nomeHtml(r,dv,ctx,cont,true)}<div class="la-card-d">${diasHtml(d,dv)}</div></div>
    <div class="la-card-n"><b>${r.premio!=null?brl(r.premio):'—'}</b><span>venc. ${atFmtBR(r.vencido_em)}</span><span>${esc(r.forma_pagto||'')}</span></div>
    <div class="la-card-s">${statusHtml(r,hoje)}</div>
    <div class="la-card-r"><span class="la-rot">Retorno</span>${retornoHtml(r)}</div>
    ${(r.tratativa||r.proxima_acao||r.prox_contato)?`<div class="la-card-r"><span class="la-rot">Comentário</span>${comentHtml(r,dv)}</div>`:''}
    <div class="la-card-a">${r.celular?telHtml(r,true):''}<button class="btn btn-ghost la-wa-g" onclick="event.stopPropagation();atAbrir('${id}')">Abrir</button></div>
  </div>`; }

/* ── a tela ── */
function viewAtrasoGlobal(){
  css();
  const hoje=atHojeLocal(), ctx=atV2Ctx(hoje);
  const todosAtivos=AT.itens.filter(escLinhaOk).filter(r=>!r.resolvido_em);
  const ativos=todosAtivos.filter(r=>atRecorte(r));
  const emRisco=ativos.filter(r=>r.status!==AT_STATUS.SUMIU);
  const soma=l=>l.reduce((s,r)=>s+(Number(r.premio)||0),0);
  const crit=emRisco.filter(r=>(atDiasAtraso(r.vencido_em,hoje)||0)>=50);
  const semTL=ativos.filter(r=>atDerivarStatus(r,hoje)===AT_STATUS.SEM);
  const sumiu=ativos.filter(r=>r.status===AT_STATUS.SUMIU).length;
  const mudos=ativos.filter(boMudo).length;
  const k2=atV2Kpis(emRisco,ctx);
  const semScript=ativos.filter(r=>!atScriptReconhecido(r));
  const semMotivo=semScript.filter(r=>!String(r.motivo_recusa||'').trim()).length;
  const orfaos=[...new Set(semScript.map(r=>String(r.motivo_recusa||'').trim()).filter(Boolean))];
  const LPS=['Daniel','Gustavo','Rebeca'];
  const lps=LPS.map(k=>{ const l=todosAtivos.filter(r=>r.lp_servico===k&&atRecorte(r,true)); return {k,n:l.length,v:soma(l)}; });
  const resolvidos=AT.itens.filter(r=>r.resolvido_em).sort((a,b)=>String(b.resolvido_em||'').localeCompare(String(a.resolvido_em||'')));
  const cont=laContagem(ativos);
  let rows=atFiltrados(); if(INV) rows=rows.slice().reverse();
  const imp=laImportado(AT.carregadoEm,hoje);
  const critOn=FAT.faixa==='50'||FAT.lente==='crit', persOn=FAT.lente==='persist', semOn=FAT.status===AT_STATUS.SEM;
  const nenhum=!critOn&&!persOn&&!semOn&&!FAT.lente&&!FAT.faixa&&!FAT.status&&!FAT.mudo;
  const kpi=(on,acao,cls,l,n,v,dica)=>`<button class="la-kpi${on?' on':''}" onclick="${acao}" title="${esc(dica)}"><span class="l">${l}</span><span class="n ${cls}">${n}</span><span class="v">${v}</span></button>`;
  const opt=(v,l,cur)=>`<option value="${esc(v)}"${String(cur||'')===String(v)?' selected':''}>${esc(l)}</option>`;
  const nMais=(FAT.lente&&FAT.lente!=='persist'&&FAT.lente!=='crit'?1:0)+(FAT.mudo?1:0)+(FAT.qcampo==='resp'?1:0)+(FAT.ord?1:0);
  const th=(o,l,cls)=>`<th class="${cls||''}"><button class="la-th" onclick="laOrd('${o}')" title="Ordenar por ${l}">${l}<span class="la-seta">${(FAT.ord||'')===o?(INV?'↑':'↓'):'↕'}</span></button></th>`;

  let corpo='', cards='';
  if(ABA==='resolv'){
    corpo=resolvidos.length?resolvidos.map(r=>`<tr onclick="atAbrir('${esc(jsq(r.id||r.apolice))}')" class="la-res">
      <td><div class="la-nome"><span class="la-av la-av-ok" aria-hidden="true">✓</span><div class="la-nome-t"><b>${esc(atTitleC(r.segurado)||'—')}</b><div class="la-meta">Apólice ${esc(r.apolice)} · ${esc(r.lp_servico||'—')}</div></div></div></td>
      <td class="la-num"><b>${r.premio!=null?brl(r.premio):'—'}</b></td><td class="la-nw">resolvido ${atFmtBR(r.resolvido_em)}</td><td class="la-txt">${esc(r.tratativa||'')}</td></tr>`).join('')
      :'<tr><td colspan="4" class="la-nada">Nenhum caso resolvido ainda.</td></tr>';
    cards=resolvidos.length?resolvidos.map(r=>`<div class="la-card la-res" onclick="atAbrir('${esc(jsq(r.id||r.apolice))}')">
      <div class="la-card-t"><div class="la-nome"><span class="la-av la-av-ok" aria-hidden="true">✓</span><div class="la-nome-t"><b>${esc(atTitleC(r.segurado)||'—')}</b><div class="la-meta">Apólice ${esc(r.apolice)} · ${esc(r.lp_servico||'—')}</div></div></div></div>
      <div class="la-card-n"><b>${r.premio!=null?brl(r.premio):'—'}</b><span>resolvido ${atFmtBR(r.resolvido_em)}</span></div></div>`).join('')
      :'<div class="la-nada">Nenhum caso resolvido ainda.</div>';
  } else if(!rows.length){
    corpo='<tr><td colspan="8" class="la-nada">Nenhuma apólice com esses filtros. <button class="btn btn-s btn-mini" onclick="FAT.q=\'\';laTudo()">Limpar filtros</button></td></tr>';
    cards='<div class="la-nada">Nenhuma apólice com esses filtros.<br><button class="btn btn-s la-wa-g" style="margin-top:8px" onclick="FAT.q=\'\';laTudo()">Limpar filtros</button></div>';
  } else if(AGRUPAR){
    laAgrupar(rows,hoje).forEach(g=>{ const cab=g.itens.length>1;
      if(cab){ const t=`<b>${esc(g.nome||'—')}</b> · ${g.itens.length} apólices · ${brl(g.v)}`;
        corpo+=`<tr class="la-grp"><td colspan="8">${t}</td></tr>`; cards+=`<div class="la-grp">${t}</div>`; }
      g.itens.forEach(r=>{ corpo+=linha(r,ctx,hoje,cont); cards+=cartao(r,ctx,hoje,cont); }); });
  } else { corpo=rows.map(r=>linha(r,ctx,hoje,cont)).join(''); cards=rows.map(r=>cartao(r,ctx,hoje,cont)).join(''); }

  const resumoNum=[brl(k2.risco)+' em risco', mudos+' '+(mudos===1?'caso mudo':'casos mudos')].concat(sumiu?[sumiu+(sumiu===1?' sumiu':' sumiram')]:[]).concat(lps.filter(p=>p.n).map(p=>p.k+' '+p.n)).join(' · ');
  $('#main').innerHTML=`<div class="la">
    <div class="la-topo">
      <h1 class="pg la-h1"><span class="la-ic" aria-hidden="true">⚠</span> Lista de Atraso</h1>
      <button class="la-imp${imp.velho?' velho':''}" onclick="atColarRelatorio()" title="Colar o relatório oficial de atraso">🕒 ${esc(imp.txt)}${imp.velho?' · reimporte':''}</button>
      <span class="la-esp"></span>
      <select class="la-sel" aria-label="LP" onchange="laSet('lp',this.value)">${opt('','Todos os LPs',FAT.lp)}${LPS.map(k=>opt(k,k,FAT.lp)).join('')}</select>
      <button class="btn btn-s la-bt" onclick="atColarRelatorio()">↻ Atualizar</button>
      <details class="la-menu"><summary class="btn btn-s la-bt" aria-label="Mais ações">⋯</summary>
        <div class="la-menu-c">
          <button onclick="atExportar()">⬇︎ Exportar o que está na tela</button>
          <button onclick="atNovo()">＋ Adicionar apólice</button>
          <button onclick="pcSimModal({titulo:'Simulador — Melhor dia de vencimento'})">🗓️ Simular postecipação</button>
          <button onclick="impAbrir('atraso','relatório de atraso')">🧾 Histórico de importações</button>
        </div></details>
    </div>
    ${AT_REMOTE?'':'<div class="la-aviso">Só neste aparelho — entre na conta para sincronizar.</div>'}
    ${delegFaixa()}${atV2Cabecalho()}
    <div class="la-kpis">
      ${kpi(nenhum,'laTudo()','la-n-ink','Apólices em atraso',emRisco.length,brl(soma(emRisco)),'Todas as apólices em atraso')}
      ${kpi(persOn,"laTog('lente','persist')",'la-n-az','Em persistência',k2.persist.n,brl(k2.persist.v),'Emitidas há até '+ctx.janela+' meses'+(k2.persist.semData?' · '+k2.persist.semData+' sem data de emissão':''))}
      ${kpi(critOn,'laCrit()','la-n-verm','Críticas (≥ 50 dias)',crit.length,brl(soma(crit)),k2.crit.cancelaMin!=null?atV2CancelaTxt(k2.crit.cancelaMin):'Nenhuma crítica')}
      ${kpi(semOn,"laTog('status','"+AT_STATUS.SEM+"')",'la-n-amar','Sem tratativa',semTL.length,brl(soma(semTL)),'Ninguém registrou tratativa ainda')}
    </div>
    <details class="la-dob" ${dobra('nums')?'open':''} ontoggle="laDobra('nums',this)"><summary><b>Mais números</b><span class="la-dob-r">${esc(resumoNum)}</span></summary>
      <div class="la-nums">
        <div><span>💰 Valor em risco</span><b>${brl(k2.risco)}</b><i>críticas + em persistência, sem contar 2×</i></div>
        <div><span>Até ${ctx.janela} m de emissão</span><b>${k2.persist.n}</b><i>${k2.persist.semData?k2.persist.semData+' sem data de emissão · ':''}${k2.persist.fora} fora da janela</i></div>
        <button class="${FAT.mudo?'on':''}" onclick="laSet('mudo',${FAT.mudo?'false':'true'})"><span>🔇 Casos mudos</span><b>${mudos}</b><i>${FAT.mudo?'✕ vendo só estes':'sem status ou sem próxima ação'}</i></button>
        ${sumiu?`<button class="${FAT.status===AT_STATUS.SUMIU?'on':''}" onclick="laTog('status','${AT_STATUS.SUMIU}')"><span>Sumiram do relatório</span><b>${sumiu}</b><i>fora da conta · verificar</i></button>`:''}
        ${lps.map(p=>`<button class="${FAT.lp===p.k?'on':''}" onclick="laTog('lp','${p.k}')"><span>LP ${p.k}</span><b>${p.n}</b><i>${brl(p.v)}</i></button>`).join('')}
      </div>
      ${semScript.length?`<div class="la-script">💬 Script de cobrança: <b>${ativos.length-semScript.length} de ${ativos.length}</b> com motivo reconhecido.${semScript.length-semMotivo?` ${semScript.length-semMotivo} com motivo ainda sem script: ${orfaos.slice(0,6).map(m=>'<b>'+esc(m)+'</b>').join(' · ')}${orfaos.length>6?' e mais '+(orfaos.length-6):''}.`:''}${semMotivo?` ${semMotivo} sem motivo informado no relatório.`:''}</div>`:''}
    </details>
    <div class="la-abas" role="tablist">
      <button role="tab" class="${ABA==='atraso'?'on':''}" onclick="laAba('atraso')">⚠ Em atraso <span>${ativos.length}</span></button>
      <button role="tab" class="${ABA==='resolv'?'on':''}" onclick="laAba('resolv')">✓ Resolvidos <span>${resolvidos.length}</span></button>
    </div>
    <div class="la-quadro">
      ${ABA==='atraso'?`<div class="la-filtros">
        <input id="la-q" class="la-busca" type="search" placeholder="Buscar segurado ou apólice…" value="${esc(FAT.q)}" oninput="laBusca(this.value)">
        <select class="la-sel" aria-label="Situação" onchange="laSet('status',this.value)">${opt('','Situação: Todas',FAT.status)}${atStatusOpcoes().concat([AT_STATUS.SUMIU]).map(s=>opt(s,s,FAT.status)).join('')}</select>
        <select class="la-sel" aria-label="Dias de atraso" onchange="laSet('faixa',this.value)">${[['','Dias: Todos'],['50','50 dias ou mais'],['30','30 a 49 dias'],['15','15 a 29 dias'],['0','Menos de 15 dias']].map(([v,l])=>opt(v,l,FAT.faixa)).join('')}</select>
        <button class="btn btn-s la-bt${AGRUPAR?' on':''}" onclick="laAgr()" title="Juntar as apólices do mesmo pagador">👥 Agrupar${AGRUPAR?' ✓':''}</button>
        <details class="la-dob la-mf" ${dobra('filtros')?'open':''} ontoggle="laDobra('filtros',this)"><summary><b>Mais filtros</b><span class="la-dob-r">${nMais?nMais+' ligado'+(nMais>1?'s':''):'nenhum ligado'}</span></summary>
          <div class="la-mf-c">
            <label>Recorte<select class="la-sel" onchange="laSet('lente',this.value)">${[['','Todas'],['hoje','📅 Próximo contato hoje'],['cartao','💳 Cartão'],['debito','🏦 Débito'],['boleto','🧾 Boleto'],['adotada','Adotadas'],['persist','Em persistência'],['crit','Críticas']].map(([v,l])=>opt(v,l,FAT.lente)).join('')}</select></label>
            <label>Buscar por<select class="la-sel" onchange="laSet('qcampo',this.value)">${opt('segurado','Segurado',FAT.qcampo==='resp'?'resp':'segurado')}${opt('resp','Responsável pelo pagamento',FAT.qcampo==='resp'?'resp':'segurado')}</select></label>
            <label>Ordenar<select class="la-sel" onchange="laSet('ord',this.value)">${[['','Mais atrasados'],['nome','Nome'],['premio','Prêmio'],['venc','Vencimento'],['prox','Próximo contato']].map(([v,l])=>opt(v,l,FAT.ord)).join('')}</select></label>
            <label class="la-chk"><input type="checkbox" ${FAT.mudo?'checked':''} onchange="laSet('mudo',this.checked)"> Só casos mudos</label>
          </div></details>
      </div>`:''}
      <div class="la-tab-w"><table class="la-tab"><thead><tr>${ABA==='atraso'
        ?th('nome','Nome')+th('premio','Prêmio','la-num')+th('','Dias','la-c')+th('venc','Venc.')+th('prox','Comentário')+'<th>Telefone</th><th>Retorno</th><th>Status</th>'
        :'<th>Nome</th><th class="la-num">Prêmio</th><th>Quando</th><th>Tratativa</th>'}</tr></thead><tbody>${corpo}</tbody></table></div>
      <div class="la-cards">${cards}</div>
    </div>
  </div>`;
}

function css(){ if(document.getElementById('la-css')) return; const s=document.createElement('style'); s.id='la-css'; s.textContent=`
.la-topo{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.la-h1{margin:0;display:flex;align-items:center;gap:8px}
.la-ic{color:var(--verm)}
.la-esp{flex:1}
.la-imp{font:inherit;font-size:12.5px;font-weight:600;border:1px solid var(--linha);background:var(--card);color:var(--muted);border-radius:99px;padding:6px 12px;cursor:pointer}
.la-imp.velho{border-color:#fecaca;background:#fff5f5;color:#b91c1c}
.la-sel{width:auto;flex:0 1 auto;font:inherit;font-size:13.5px;padding:8px 10px;border:1px solid var(--linha);border-radius:10px;background:var(--card);color:var(--ink);max-width:100%}
.la-bt{min-height:38px}
.la-bt.on{border-color:var(--azul);color:var(--azul);background:var(--azul-claro)}
.la-menu{position:relative}
.la-menu>summary{list-style:none;cursor:pointer;font-weight:800;display:inline-flex;align-items:center}
.la-menu>summary::-webkit-details-marker{display:none}
.la-menu-c{position:absolute;right:0;top:calc(100% + 6px);z-index:30;background:var(--card);border:1px solid var(--linha);border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.14);padding:6px;min-width:250px;display:flex;flex-direction:column}
.la-menu-c button{font:inherit;font-size:13.5px;text-align:left;background:none;border:0;border-radius:8px;padding:10px 12px;cursor:pointer;color:var(--ink)}
.la-menu-c button:hover{background:var(--fundo)}
.la-aviso{font-size:12.5px;color:var(--muted);margin-top:6px}
.la-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:14px 0 10px}
.la-kpi{font:inherit;display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid var(--linha);border-radius:14px;padding:12px 16px;cursor:pointer;text-align:left;min-height:66px;color:var(--ink)}
.la-kpi:hover{border-color:var(--azul)}
.la-kpi:focus-visible{outline:2px solid var(--azul);outline-offset:2px}
.la-kpi.on{border:2px solid var(--ink);padding:11px 15px}
.la-kpi .l{font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);flex:1;min-width:0}
.la-kpi .n{font-size:27px;font-weight:800;line-height:1}
.la-kpi .v{font-size:12.5px;color:var(--muted);white-space:nowrap}
.la-n-ink{color:var(--ink)}.la-n-az{color:var(--azul)}.la-n-verm{color:var(--verm)}.la-n-amar{color:#d97706}
.la-dob{background:var(--card);border:1px solid var(--linha);border-radius:12px;margin-bottom:12px}
.la-dob>summary{cursor:pointer;padding:10px 14px;font-size:13px;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.la-dob-r{color:var(--muted);font-size:12.5px}
.la-nums{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;padding:4px 12px 12px}
.la-nums>*{font:inherit;text-align:left;background:var(--fundo);border:1px solid transparent;border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;gap:2px;color:var(--ink)}
.la-nums>button{cursor:pointer}.la-nums>button:hover{border-color:var(--azul)}.la-nums>.on{border-color:var(--azul);background:var(--azul-claro)}
.la-nums span{font-size:11.5px;color:var(--muted);font-weight:600}.la-nums b{font-size:18px}.la-nums i{font-style:normal;font-size:11.5px;color:var(--muted)}
.la-script{font-size:12px;color:var(--muted);padding:0 14px 12px}
.la-abas{display:flex;gap:4px;border-bottom:1px solid var(--linha);margin-bottom:12px}
.la-abas button{font:inherit;font-size:14.5px;font-weight:700;background:none;border:0;border-bottom:3px solid transparent;padding:10px 14px;cursor:pointer;color:var(--muted);display:flex;align-items:center;gap:8px}
.la-abas button.on{color:var(--verm);border-bottom-color:var(--verm)}
.la-abas button:last-child.on{color:var(--verde);border-bottom-color:var(--verde)}
.la-abas span{font-size:12px;background:var(--fundo);border-radius:99px;padding:2px 9px;color:var(--cinza)}
.la-abas .on span{background:var(--verm-bg);color:#b91c1c}
.la-abas button:last-child.on span{background:var(--verde-bg);color:#15803d}
.la-quadro{background:var(--card);border:1px solid var(--linha);border-radius:14px;overflow:hidden}
.la-filtros{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start;padding:12px;border-bottom:1px solid var(--linha)}
.la-busca{width:auto;font:inherit;font-size:14px;flex:1 1 240px;min-width:0;padding:9px 12px;border:1px solid var(--linha);border-radius:10px}
.la-mf{margin:0;flex:0 1 auto}
.la-mf[open]{flex:1 1 100%}
.la-mf>summary{padding:8px 12px}
.la-mf-c{display:flex;gap:12px;flex-wrap:wrap;padding:2px 12px 12px;align-items:flex-end}
.la-mf-c .la-sel{min-width:190px}
.la-mf-c label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--muted);font-weight:600}
.la-mf-c .la-chk{flex-direction:row;align-items:center;gap:6px;font-size:13.5px;color:var(--ink);min-height:38px}
.la-tab-w{overflow-x:auto}
.la-tab{width:100%;border-collapse:collapse;font-size:13px}
.la-tab th{text-transform:none;letter-spacing:0;text-align:left;font-size:11.5px;color:var(--muted);font-weight:700;padding:10px 8px;background:var(--fundo);white-space:nowrap}
.la-th{font:inherit;background:none;border:0;padding:0;color:inherit;cursor:pointer;display:inline-flex;gap:5px;align-items:center}
.la-seta{opacity:.55}
.la-tab td{padding:11px 8px;border-top:1px solid var(--linha);vertical-align:middle}
.la-tab tbody tr{cursor:pointer}
.la-tab tbody tr:hover td{background:#f8fafc}
.la-tab tr.la-grp td{background:var(--azul-claro);font-size:12.5px;padding:7px 12px;cursor:default}
.la-num{text-align:right;white-space:nowrap}.la-c{text-align:center}.la-nw{white-space:nowrap}
.la-txt{max-width:180px;font-size:12.5px;color:var(--cinza)}
.la-nome{display:flex;gap:10px;align-items:flex-start;min-width:0}
.la-tab td:first-child{min-width:215px}
.la-av{flex:0 0 34px;width:34px;height:34px;border-radius:50%;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center}
.la-av-ok{background:var(--verde)}
.la-nome-t{min-width:0}
.la-nome-l b{font-size:13.5px}
.la-mais{font:inherit;font-size:11px;font-weight:700;border:0;background:var(--roxo-bg);color:var(--roxo);border-radius:99px;padding:2px 8px;cursor:pointer;white-space:nowrap}
.la-meta{font-size:11.5px;color:var(--muted);margin-top:2px}
.la-hoje{color:var(--verm);font-weight:700}
.la-selos{display:flex;gap:6px;flex-wrap:wrap;margin-top:3px}.la-selos:empty{display:none}
.la-sub{font-size:11.5px;color:var(--muted)}.la-sub-az{color:var(--azul);font-weight:700}
.la-adot{font-size:11px;font-weight:600;background:var(--verde-bg);color:#15803d;border:1px solid #bbf7d0;border-radius:6px;padding:1px 7px}
.la-dias{display:inline-block;font-weight:800;font-size:13px;border-radius:99px;padding:3px 11px;white-space:nowrap}
.la-d-crit{background:var(--verm-bg);color:#b91c1c}.la-d-alto{background:var(--amarelo-bg);color:var(--amarelo)}.la-d-med{background:var(--azul-claro);color:#1d4ed8}.la-d-leve{background:#f1f5f9;color:var(--muted)}
.la-canc{font-size:10.5px;color:var(--verm);font-weight:700;margin-top:3px;line-height:1.2;max-width:84px;margin-left:auto;margin-right:auto}
.la-clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.la-bdg{margin-top:3px;font-size:10.5px;padding:2px 8px}
.la-vazio{color:var(--muted)}
.la-wa{color:var(--ink);text-decoration:none;white-space:nowrap}.la-wa:hover{color:var(--verde);text-decoration:underline}
.la-nada{padding:26px 14px;text-align:center;color:var(--muted);font-size:13.5px}
.la-res{opacity:.8}
.la-cards{display:none}
@media(max-width:980px){
  .la-topo .la-esp{display:none}
  .la-topo .la-sel{flex:1 1 140px}
  .la-sel,.la-busca{font-size:16px;min-height:44px;box-sizing:border-box}
  .la-busca{height:44px}
  .la-bt,.la-imp{min-height:44px}
  .la-menu-c button{min-height:44px}
  .la-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .la-kpi{flex-wrap:wrap;padding:10px 12px;gap:4px 8px}.la-kpi.on{padding:9px 11px}
  .la-kpi .l{flex:1 1 100%}.la-kpi .n{font-size:24px}
  .la-dob>summary{min-height:44px;align-items:center}
  .la-nums>button{min-height:44px}
  .la-abas button{min-height:44px;padding:10px 10px;font-size:14px}
  .la-filtros>.la-sel{flex:1 1 140px}
  .la-filtros>.la-bt{flex:1 1 120px;justify-content:center}
  .la-mf{flex:1 1 100%}
  .la-mf-c label{flex:1 1 100%}.la-mf-c .la-chk{min-height:44px}
  .la-mf-c .la-chk input{width:22px;height:22px;font-size:16px}
  .la-tab-w{display:none}
  .la-cards{display:flex;flex-direction:column}
  .la-card{padding:12px;border-top:1px solid var(--linha);display:flex;flex-direction:column;gap:8px;cursor:pointer}
  .la-cards>.la-card:first-child{border-top:0}
  .la-card-t{display:flex;gap:8px;justify-content:space-between;align-items:flex-start}
  .la-card-d{text-align:right;flex:0 0 auto}.la-card-d .la-canc{margin-right:0}
  .la-card-n{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;font-size:12.5px;color:var(--muted)}.la-card-n b{font-size:16px;color:var(--ink)}
  .la-card-r{font-size:12.5px;color:var(--cinza)}
  .la-rot{display:block;font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
  .la-card-a{display:flex;gap:8px}
  .la-wa-g{flex:1;min-height:44px;display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
  .la-nome-l{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px}
  .la-mais{min-height:44px;min-width:44px;background:none;padding:0 4px;font-size:12.5px;text-decoration:underline}
  .la-cards .la-grp{background:var(--azul-claro);font-size:12.5px;padding:8px 12px;border-top:1px solid var(--linha)}
}`; document.head.appendChild(s); }

function atrasoGlobalSelfTests(ok){
  const H=new Date(2026,11,7);
  ok('ATRASO-GLOBAL-V1: o selo do relatório diz há quanto tempo foi importado e pede reimporte quando passa de 3 dias',
    laImportado('2026-12-07',H).txt==='Importado hoje'&&!laImportado('2026-12-06',H).velho&&laImportado('2026-12-01',H).velho&&/há 6 dias/.test(laImportado('2026-12-01',H).txt)&&/cerca de 1 mês/.test(laImportado('2026-11-03',H).txt)&&laImportado(null,H).velho);
  ok('ATRASO-GLOBAL-V1: a pílula de dias segue as faixas do filtro (≥50 crítica · 30–49 · 15–29 · <15)',
    laDiasCls(50)==='la-d-crit'&&laDiasCls(49)==='la-d-alto'&&laDiasCls(30)==='la-d-alto'&&laDiasCls(15)==='la-d-med'&&laDiasCls(14)==='la-d-leve');
  ok('ATRASO-GLOBAL-V1: Agrupar junta as apólices pelo PAGADOR (responsável antes do segurado), grupo mais atrasado primeiro', (()=>{
    const l=[{apolice:'1',segurado:'Fulano Um',vencido_em:'2026-11-27',premio:10},{apolice:'2',segurado:'Beltrana Dois',resp_pagto:'Sicrano Três',vencido_em:'2026-09-01',premio:20},{apolice:'3',segurado:'Sicrano Três',vencido_em:'2026-10-01',premio:30}];
    const g=laAgrupar(l,H), c=laContagem(l);
    return g.length===2&&g[0].itens.length===2&&g[0].itens[0].apolice==='2'&&g[0].v===50&&g[1].itens[0].apolice==='1'&&c[laPagador(l[1])]===2&&laIniciais('fulano de tal')==='FT'; })());
  ok('ATRASO-GLOBAL-V1: a tela nova lê a MESMA lista do Exportar (atFiltrados) e abre a MESMA ficha (atAbrir); blocos dobráveis nascem fechados e sem abrir/recolher tudo',
    /atFiltrados\(\)/.test(String(viewAtrasoGlobal))&&/atAbrir\(/.test(String(linha))&&!/<details[^>]*\sopen[\s>]/.test(String(viewAtrasoGlobal))&&!/recolher tudo|abrir tudo/i.test(String(viewAtrasoGlobal))
    &&/novoOn\('atraso-global'\)/.test(String(W.viewLpAtrasos||(typeof viewLpAtrasos==='function'?viewLpAtrasos:''))));
}
W.viewAtrasoGlobal=viewAtrasoGlobal; W.atrasoGlobalSelfTests=atrasoGlobalSelfTests;
})();
