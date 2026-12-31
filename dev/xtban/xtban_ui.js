/* ---------- Investimentos: análise da XTB (motor em XA) ---------- */
/* estado: S.xaM (€/%), S.xaF (m/y), S.xaSel, S.xaOpen, S.xaAll, S.xaY — podem ainda não existir no primeiro desenho */
function xaCol(v){return v>=0?"var(--in)":"var(--out)"}
function xaDem(d){return d?'<span class="demo-tag">exemplo</span>':""}
function renderXan(all){if(!$("#xaBody")||S.isub!=="xan")return;S.xaM=S.xaM||"eur";S.xaF=S.xaF||"m";
  const L=all.filter(x=>x.i.source==="xtb"),today=todayISO(),A=XA.analyze(L,today),P=portStats(L),T=A.T,acct=S.items.get("xtbacct")||null;
  // hero
  $("#iEye").textContent="Resultado na XTB";$("#iVal").textContent=seur0(T.tot);
  $("#iSub").innerHTML=L.length?`valor hoje ${eur0(T.val)} · investido ${eur0(T.basis)}${T.totPct!=null?` · <b class="num" style="color:${xaCol(T.tot)}">${spct(T.totPct)}</b>`:""}${A.first?` · desde ${dmy(A.first)}`:""}`:"Ainda sem posições da XTB.";
  const up=L.map(x=>x.i.updated).filter(Boolean).sort().pop();
  $("#iFresh").textContent=(up?"Do extrato importado a "+dmy(up)+".":"")+(L.some(x=>x.i.demo)?" Inclui posições de exemplo.":"");
  // KPIs
  $("#xaKpis").innerHTML=
    `<div class="kpi" title="Dividendos recebidos e ganho das vendas"><span class="eyebrow">Lucro real (no bolso)</span><span class="v" style="color:${xaCol(T.real)}">${seur(T.real)}</span><span class="foot">${eur0(T.income)} dividendos · ${seur0(T.realized)} vendas</span></div>`+
    `<div class="kpi" title="Valorização do que ainda tens. Só passa a real quando vendes"><span class="eyebrow">Lucro potencial (por vender)</span><span class="v" style="color:${xaCol(T.unreal)}">${seur(T.unreal)}</span><span class="foot">${T.inv?chip(T.unreal>=0?"good":"bad",spct(T.unreal/T.inv))+" se vendesses hoje":"sem posições abertas"}</span></div>`+
    `<div class="kpi" title="Crescimento médio por ano, com o lucro real e o potencial, desde cada compra"><span class="eyebrow">Retorno anual</span><span class="v"${P.cagr!=null?` style="color:${xaCol(P.cagr)}"`:""}>${P.cagr==null?"—":spct(P.cagr)}</span><span class="foot">${P.cagr==null?"precisa de 3 meses e da data de compra":"média por ano, real + potencial"}</span></div>`+
    `<div class="kpi" title="Dividendos brutos pagos nos últimos 12 meses, segundo o extrato"><span class="eyebrow">Dividendos em 12 meses</span><span class="v">${eur(A.div12)}</span><span class="foot">${A.yield12?pct(A.yield12)+" do valor de hoje · "+eur0(A.div12/12)+" por mês":"nenhum no extrato"}</span></div>`;
  xaPos(A);xaConc(A);xaSales(A);xaFlow(A,today);xaTax(A,today);xaIns(A,acct);
}
function xaPos(A){const m=S.xaM,val=p=>m==="pct"?p.pct:p.tot,R=A.pos.slice().sort((a,b)=>val(b)-val(a)),max=Math.max(1e-9,...R.map(p=>Math.abs(val(p))));
  document.querySelectorAll("#xaPosSeg [data-xm]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.xm===m)));
  if(!R.length){$("#xaPos").innerHTML=`<p class="xa-empty">Ainda não há posições da XTB. Importa o extrato do xStation.</p>`;$("#xaPosAll").hidden=true;return}
  const shown=S.xaAll?R:R.slice(0,8);
  $("#xaPos").innerHTML=shown.map(p=>{const v=val(p),w=Math.abs(v)/max*50,on=S.xaOpen===p.id,id=esc(p.id);
    const lab=`${p.name}: ${m==="pct"?spct(p.pct):seur(p.tot)}`;
    return `<div class="xa-wrap"><button type="button" class="xa-row" data-xo="${id}" aria-expanded="${on}" aria-label="${esc(lab)}">
      <span class="xa-n"><b>${esc(p.name)}</b><small>${clsTile(p.cls)}${esc(p.ticker||p.cls)}${p.closed?" · fechada":""}${xaDem(p.demo)}</small></span>
      <span class="xa-bar" aria-hidden="true"><i style="${v>=0?"left:50%":"right:50%"};width:${w.toFixed(2)}%;background:${xaCol(v)}"></i></span>
      <span class="xa-v" style="color:${xaCol(v)}">${m==="pct"?spct(p.pct):seur0(p.tot)}<small>${m==="pct"?seur0(p.tot):p.basis?spct(p.pct):""}</small></span></button>`+
      (on?`<div class="xa-det"><div>Investido<b>${eur(p.basis)}</b></div><div>${p.closed?"Já vendida":"Valor hoje"}<b>${p.closed?"—":eur(p.val)}</b></div><div>Lucro real<b style="color:${xaCol(p.real)}">${seur(p.real)}</b></div><div>Lucro potencial<b style="color:${xaCol(p.unreal)}">${seur(p.unreal)}</b></div>${p.since?`<div>Primeira compra<b>${dmy(p.since)}</b></div>`:""}</div>`:"")+`</div>`}).join("");
  $("#xaPosAll").hidden=R.length<=8;$("#xaPosAll").textContent=S.xaAll?"Ver menos":`Ver todas (${R.length})`;$("#xaPosAll").setAttribute("aria-expanded",String(S.xaAll))}
function xaConc(A){const C=A.conc;
  if(!C.n){$("#xaConc").innerHTML=`<p class="xa-empty">Sem posições abertas na XTB.</p>`;return}
  const top=C.rows[0],eff=C.eff;
  $("#xaConc").innerHTML=`<div class="xa-stats"><div>Maior posição<b>${pct(C.top1)}</b><span>${esc(top.ticker||top.name)}</span></div><div>3 maiores<b>${pct(Math.min(1,C.top3))}</b><span>do valor</span></div><div>Equivale a<b>${(Math.round(eff*10)/10).toString().replace(".",",")}</b><span>${eff<1.95?"posição":"posições"} iguais</span></div></div>`+
    (C.cls.length>1?`<div class="srcbar" role="img" aria-label="${esc(C.cls.map(c=>c.cls+" "+pct(c.w)).join(", "))}">${C.cls.map(c=>`<i style="width:${c.w*100}%;background:${clsColor(c.cls)}"></i>`).join("")}</div><div class="xa-cls">${C.cls.map(c=>`<span><i class="dot" style="background:${clsColor(c.cls)}"></i>${esc(c.cls)} ${pct(c.w)}</span>`).join("")}</div>`:"")+
    C.rows.slice(0,8).map(r=>`<div class="xa-w"><span>${clsTile(r.cls)}<span title="${esc(r.name)}">${esc(r.name)}</span>${xaDem(r.demo)}</span><span class="xa-wb" aria-hidden="true"><i style="width:${(r.w/C.top1*100).toFixed(1)}%;background:${clsColor(r.cls)}"></i></span><span class="num">${pct(r.w)}</span></div>`).join("")+
    (C.n>8?`<p class="note" style="margin:6px 0 0">E mais ${C.n-8} ${C.n-8===1?"posição":"posições"} com ${pct(C.rows.slice(8).reduce((a,r)=>a+r.w,0))} no total.</p>`:"")}
function xaSales(A){const S2=A.sales;
  if(!S2.n){$("#xaSales").innerHTML=`<p class="xa-empty">${A.undatedN?"As vendas que tens foram registadas sem data. Importa o extrato da XTB outra vez para as veres aqui.":"Ainda não vendeste nada na XTB. Quando venderes, aparece aqui quantas vendas deram lucro."}</p>`;return}
  const line=(t,e)=>`<div class="xa-sl"><span>${t}<b style="display:block">${esc(e.name)}${xaDem(e.demo)}</b><small>${dmy(e.d)}${e.q?" · "+NUM.format(e.q)+(e.q===1?" unidade":" unidades"):""} · vendeste por ${eur(e.v)}</small></span><span class="num"><b style="color:${xaCol(e.a)}">${seur(e.a)}</b><small>${e.c?spct(e.a/e.c):""}</small></span></div>`;
  $("#xaSales").innerHTML=`<p style="margin:8px 0 4px"><b>${S2.wins} de ${S2.n}</b> ${S2.n===1?"venda deu":"vendas deram"} lucro (${pct(S2.rate)}).</p>
    <div class="xa-meter" role="img" aria-label="${pct(S2.rate)} das vendas com lucro"><i style="width:${S2.rate*100}%"></i></div>
    <div class="xa-stats"><div>Ganho médio<b style="color:var(--in)">${S2.wins?seur0(S2.avgWin):"—"}</b><span>nas que deram lucro</span></div><div>Perda média<b style="color:var(--out)">${S2.losses?seur0(S2.avgLoss):"—"}</b><span>nas que deram perda</span></div><div>Saldo<b style="color:${xaCol(S2.net)}">${seur0(S2.net)}</b><span>de todas</span></div></div>`+
    (S2.best.a>0?line("Melhor venda",S2.best):"")+(S2.worst.a<0?line("Pior venda",S2.worst):"")+
    (A.undatedN?`<p class="note" style="margin:8px 0 0">Há ${A.undatedN===1?"1 venda":A.undatedN+" vendas"} sem data (${seur0(A.undated)}) que não entram nestas contas.</p>`:"")}
function xaFlow(A,today){const B=S.xaF==="y"?XA.years(A.ev,today):XA.months(A.ev,today,12);
  document.querySelectorAll("#xaFlowSeg [data-xf]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.xf===S.xaF)));
  const lab=b=>S.xaF==="y"?b.key:cap(MONTHS[+b.key.slice(5)-1])+" "+b.key.slice(0,4),sh=b=>S.xaF==="y"?b.key:MSHORT[+b.key.slice(5)-1];
  const D=B.reduce((a,b)=>a+b.div,0),G=B.reduce((a,b)=>a+b.gain+b.loss,0);
  $("#xaFlowSub").textContent=B.length&&(D||G)?`${S.xaF==="y"?"Desde "+B[0].key:"Nos últimos 12 meses"}: ${eur0(D)} em dividendos e ${seur0(G)} das vendas.`:"";
  if(!B.some(b=>b.ev.length)){$("#xaFlow").innerHTML=`<p class="xa-empty">${S.xaF==="y"?"O extrato ainda não tem dividendos nem vendas com data.":"Sem dividendos nem vendas nos últimos 12 meses."}</p>`;$("#xaFlowSel").innerHTML="";return}
  if(S.xaSel&&!B.some(b=>b.key===S.xaSel&&b.ev.length))S.xaSel=null;
  const Wd=chartW("#xaFlow"),H=190,Lp=50,R=6,Tp=10,Bt=24,iw=Wd-Lp-R,ih=H-Tp-Bt;
  const pMax=Math.max(0,...B.map(b=>b.div+b.gain)),nMax=Math.max(0,...B.map(b=>-b.loss));
  const top=pMax>0?niceMax(pMax):nMax>0?0:100,bot=nMax>0?niceMax(nMax):0,u=ih/(top+bot),y0=Tp+top*u,gw=iw/B.length,bw=Math.max(8,Math.min(40,gw*.62)),rx=Math.min(4,bw/2);
  let g=`<svg viewBox="0 0 ${Wd} ${H}" role="group" aria-label="Dividendos e vendas por ${S.xaF==="y"?"ano":"mês"}">`;
  [[top,Tp],[0,y0]].concat(bot?[[-bot,Tp+ih]]:[]).concat(top?[[top/2,Tp+top*u/2]]:[]).forEach(([v,y])=>{g+=`<line x1="${Lp}" x2="${Wd-R}" y1="${y}" y2="${y}" style="stroke:var(--line)${v===0?";stroke-width:1.4":""}"/><text x="${Lp-8}" y="${y+4}" text-anchor="end">${v<0?"−":""}${COMPACT.format(Math.abs(v))}</text>`});
  B.forEach((b,j)=>{const x=Lp+gw*j+(gw-bw)/2,on=S.xaSel===b.key,dim=S.xaSel&&!on,op=dim?.35:1,has=b.ev.length;
    const hd=b.div*u,hg=b.gain*u,hl=-b.loss*u;
    const t=`${lab(b)}: ${has?`${eur(b.div)} em dividendos, ${seur(b.gain+b.loss)} das vendas`:"nada recebido"}`;
    g+=`<g class="xab" data-xs="${b.key}"${has?` tabindex="0" role="button" aria-pressed="${on}"`:""} aria-label="${esc(t)}"><title>${esc(t)}</title><rect class="hit" x="${Lp+gw*j}" y="${Tp}" width="${gw}" height="${ih}" style="fill:transparent"/>`+
      (hd?`<rect class="m" x="${x}" y="${y0-hd}" width="${bw}" height="${Math.max(2,hd)}" rx="${rx}" style="fill:var(--in);opacity:${op}"/>`:"")+
      (hg?`<rect class="m" x="${x}" y="${y0-hd-hg}" width="${bw}" height="${Math.max(2,hg)}" rx="${rx}" style="fill:var(--accent);opacity:${op}"/>`:"")+
      (hl?`<rect class="m" x="${x}" y="${y0}" width="${bw}" height="${Math.max(2,hl)}" rx="${rx}" style="fill:var(--out);opacity:${op}"/>`:"")+
      `<text x="${Lp+gw*j+gw/2}" y="${H-6}" text-anchor="middle" style="${on?"fill:var(--ink);font-weight:600":""}">${S.xaF!=="y"&&gw<34?sh(b).charAt(0).toUpperCase():sh(b)}</text></g>`});
  $("#xaFlow").innerHTML=g+"</svg>";
  const sel=B.find(b=>b.key===S.xaSel);
  $("#xaFlowSel").innerHTML=sel?`<div class="dvm"><div class="cardhead" style="margin:0"><b>${lab(sel)} · ${seur(sel.div+sel.gain+sel.loss)}</b><button class="link" type="button" data-xs="">Fechar</button></div>
    ${sel.ev.map(e=>`<div class="dvml"><span>${esc(e.name)}${xaDem(e.demo)}<small style="display:block;font-size:.75rem;color:var(--ink-2)">${dmy(e.d)} · ${e.k==="div"?"dividendo":"venda"+(e.q?" de "+NUM.format(e.q):"")}</small></span><span class="num" style="color:${xaCol(e.a)}">${seur(e.a)}${e.k==="sale"?`<small>vendeste por ${eur(e.v)}</small>`:""}</span></div>`).join("")}</div>`:""}
function xaTax(A,today){const yT=today.slice(0,4),ys=[...new Set(A.ev.map(e=>e.d.slice(0,4)).concat([yT]))].sort().reverse();
  if(!S.xaY||!ys.includes(S.xaY))S.xaY=ys.find(y=>A.ev.some(e=>e.k==="sale"&&e.d.startsWith(y)))||yT;
  $("#xaTaxY").innerHTML=ys.map(y=>`<option value="${y}"${y===S.xaY?" selected":""}>${y}</option>`).join("");
  const t=XA.tax(A.ev,S.xaY,.28);
  $("#xaTax").innerHTML=`<div><span>Vendas</span><b>${t.n}</b><span>${t.n?"recebeste "+eur(t.sold):"nenhuma em "+t.year}</span></div>
    <div><span>Mais-valias</span><b style="color:${t.gains?"var(--in)":"inherit"}">${t.gains?seur(t.gains):eur(0)}</b><span>vendas com ganho</span></div>
    <div><span>Menos-valias</span><b style="color:${t.losses?"var(--out)":"inherit"}">${t.losses?seur(t.losses):eur(0)}</b><span>vendas com perda</span></div>
    <div><span>Saldo do ano</span><b style="color:${xaCol(t.net)}">${seur(t.net)}</b><span>${t.net<0?"perda: não há IRS a pagar":"ganhos menos perdas"}</span></div>
    <div><span>IRS estimado</span><b>${eur(t.irs)}</b><span>28% do saldo positivo</span></div>
    <div><span>Dividendos brutos</span><b>${eur(t.div)}</b><span>${t.nDiv?t.nDiv+(t.nDiv===1?" pagamento":" pagamentos"):"nenhum em "+t.year}</span></div>`;
  $("#xaTaxNote").textContent="Estimativa com a taxa de 28%, sem comissões nem a opção de englobar. Um saldo negativo pode ser levado para os anos seguintes se optares pelo englobamento. Confirma sempre na tua declaração."+(A.undatedN?` Há ${A.undatedN===1?"1 venda":A.undatedN+" vendas"} sem data que não estão aqui: importa o extrato outra vez.`:"")}
function xaIns(A,acct){const X=[],P=A.pos,C=A.conc,best=[...P].sort((a,b)=>b.tot-a.tot)[0],worst=[...P].sort((a,b)=>a.tot-b.tot)[0];
  if(best&&best.tot>0)X.push(["good","melhor",`<b>${esc(best.name)}</b> é a que mais te deu: <span class="num">${seur0(best.tot)}</span>${best.basis?` (${spct(best.pct)})`:""}.`]);
  if(worst&&worst.tot<0)X.push(["bad","pior",`<b>${esc(worst.name)}</b> é a que mais te tirou: <span class="num">${seur0(worst.tot)}</span>${worst.basis?` (${spct(worst.pct)})`:""}.`]);
  if(C.n){if(C.top1>.4&&C.n>1)X.push(["warn","peso",`<b>${esc(C.rows[0].name)}</b> vale ${pct(C.top1)} do que tens na XTB. Se cair, leva grande parte da conta com ela.`]);
    else if(C.n>=3&&C.eff>=5)X.push(["good","dispersa",`O dinheiro está bem repartido: é como ter ${Math.round(C.eff)} posições do mesmo tamanho.`]);
    const etf=C.cls.find(c=>c.cls==="ETF");if(etf&&C.cls.length>1)X.push(["neutral","ETF",`${pct(etf.w)} está em ETF, que já juntam muitas empresas numa só posição.`]);
    const cr=C.cls.find(c=>c.cls==="Cripto");if(cr&&cr.w>.1)X.push(["warn","cripto",`Cripto pesa ${pct(cr.w)} na XTB. É a classe que mais sobe e desce.`])}
  if(A.sales.n>=3)X.push([A.sales.rate>=.5?"good":"warn","vendas",`${A.sales.wins} das tuas ${A.sales.n} vendas deram lucro. ${A.sales.avgLoss&&A.sales.avgWin&&-A.sales.avgLoss>A.sales.avgWin?"As perdas, em média, são maiores do que os ganhos.":"Em média, ganhas mais do que perdes por venda."}`]);
  if(A.div12)X.push(["good","dividendos",`Nos últimos 12 meses recebeste <span class="num">${eur(A.div12)}</span> em dividendos, cerca de <span class="num">${eur0(A.div12/12)}</span> por mês.`]);
  if(acct&&(+acct.dep||+acct.wd))X.push(["neutral","depósitos",`No período do extrato depositaste <span class="num">${eur0(Math.abs(+acct.dep||0))}</span>${+acct.wd?` e levantaste <span class="num">${eur0(Math.abs(+acct.wd))}</span>`:""} na XTB.`]);
  if(acct&&+acct.interest)X.push(["good","juros",`A XTB pagou-te <span class="num">${eur(+acct.interest)}</span> de juros pelo dinheiro parado. Não entram no lucro das posições.`]);
  if(!acct&&A.pos.length)X.push(["neutral","extrato","Importa o extrato outra vez para veres também os depósitos e os juros do dinheiro parado."]);
  $("#xaIns").innerHTML=X.map(([c,t,h])=>`<li>${chip(c,t)}<span>${h}</span></li>`).join("");$("#xaInsCard").hidden=!X.length}
$("#xaBody").addEventListener("click",e=>{let b=e.target.closest("[data-xm]");if(b){S.xaM=b.dataset.xm;return renderInv()}
  b=e.target.closest("[data-xo]");if(b){S.xaOpen=S.xaOpen===b.dataset.xo?null:b.dataset.xo;renderInv();const n=$(`#xaPos [data-xo="${CSS.escape(b.dataset.xo)}"]`);if(n)n.focus();return}
  b=e.target.closest("[data-xf]");if(b){S.xaF=b.dataset.xf;S.xaSel=null;return renderInv()}
  b=e.target.closest("[data-xs]");if(b){const k=b.dataset.xs;S.xaSel=k&&S.xaSel!==k?k:null;renderInv();const n=k&&$(`#xaFlow [data-xs="${k}"]`);if(n)n.focus();return}
  if(e.target.closest("#xaPosAll")){S.xaAll=!S.xaAll;renderInv()}});
$("#xaFlow").addEventListener("keydown",e=>{const b=e.target.closest("[data-xs][tabindex]");if(b&&(e.key==="Enter"||e.key===" ")){e.preventDefault();b.dispatchEvent(new MouseEvent("click",{bubbles:true}))}});
$("#xaTaxY").addEventListener("change",e=>{S.xaY=e.target.value;renderInv()});
$("#xaGo").onclick=()=>setIsub("xan");
