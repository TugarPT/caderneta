/* ---------- independência financeira (FIRE): interface; motor em FI ---------- */
function fiDoc(){return Object.assign({ret:5,swr:4},S.items.get("fire")||{})}
function fiHist(){const all=txs(),real=all.filter(t=>!t.demo);return FI.history(real.length?real:all,todayISO(),isOut)}
function fiNW(){const h=nwAt(todayISO(),nwCtx(txs(),settings()));return h.liq+h.port+(h.loan||0)}
function fiNum(v){return v===""||v==null||!isFinite(+v)?null:+v}
/* parâmetros efetivos: o que escreveste ou, se vazio, o histórico */
function fiParams(){const d=fiDoc(),H=fiHist(),y=new Date().getFullYear(),nw=fiNW();
  const age=d.birth?y-d.birth+(new Date().getMonth()>=6?.5:0):null;
  return{d,H,nw,p:{age,exp:fiNum(d.exp)!=null?+d.exp:Math.max(0,H.exp),save:fiNum(d.save)!=null?+d.save:H.save,cap:fiNum(d.cap)!=null?+d.cap:Math.max(0,nw),ret:fiNum(d.ret)!=null?+d.ret:5,swr:fiNum(d.swr)!=null&&+d.swr>0?+d.swr:4,until:100}}}
function fiYM(months){const y=Math.floor(months/12),m=months%12;return (y?y+(y===1?" ano":" anos"):"")+(y&&m?" e ":"")+(m?m+(m===1?" mês":" meses"):"")||"já"}
function fiAgeTxt(a){return Math.floor(a+1e-9)+" anos"}
function renderFire(){if(!$("#tab-fire"))return;const {d,H,nw,p}=fiParams();
  const ask=!d.birth;$("#fiAsk").hidden=!ask;$("#fiBody").hidden=ask;
  if(ask){$("#fiAskNote").textContent=H.n?`Já temos ${H.n} ${H.n===1?"mês":"meses"} de movimentos: gastas em média ${eur0(H.exp)} e poupas ${eur0(H.save)} por mês.`:"Ainda não há meses completos de movimentos; vais poder escrever os valores à mão.";return}
  // campos (não mexe no que estás a escrever)
  const set=(id,v,ph)=>{const el=$(id);if(document.activeElement!==el)el.value=v==null||v===""?"":numStr(Math.round(+v*100)/100);el.placeholder=ph};
  set("#fiBirth",d.birth,"");$("#fiBirth").value=document.activeElement===$("#fiBirth")?$("#fiBirth").value:String(d.birth||"");
  set("#fiExp",fiNum(d.exp),H.n?numStr(Math.round(H.exp)):"Ex.: 1500");set("#fiSave",fiNum(d.save),H.n?numStr(Math.round(H.save)):"Ex.: 500");set("#fiCap",fiNum(d.cap),numStr(Math.round(nw)));
  set("#fiRet",fiNum(d.ret),"5");set("#fiSwr",fiNum(d.swr),"4");
  $("#fiExpS").textContent=fiNum(d.exp)!=null?"Escrito por ti.":H.n?`Média dos teus últimos ${H.n} ${H.n===1?"mês":"meses"} (sem o dinheiro que foi para investimentos).`:"Sem histórico: escreve quanto gastas.";
  $("#fiSaveS").textContent=fiNum(d.save)!=null?"Escrito por ti.":H.n?`Receitas − despesas, média de ${H.n} ${H.n===1?"mês":"meses"}. Inclui o que mandas para investir.`:"Sem histórico: escreve quanto poupas.";
  $("#fiCapS").textContent=fiNum(d.cap)!=null?"Escrito por ti.":"O teu património de hoje (contas + investimentos − créditos), como no Dashboard.";
  document.querySelectorAll("#fiRetSeg [data-fr]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.fr===p.ret)));
  document.querySelectorAll("#fiSwrSeg [data-fs]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.fs===p.swr)));
  $("#fiReset").hidden=["exp","save","cap"].every(k=>fiNum(d[k])==null)&&p.ret===5&&p.swr===4;
  const R=FI.run(p),T=R.target,y0=new Date().getFullYear();
  // destaque
  let h;if(!(p.exp>0))h=`<div class="fi-h1"><span class="eyebrow">Falta um número</span><b class="fi-big">Quanto gastas por mês?</b><span>Escreve em “Os teus números” para calcular.</span></div>`;
  else if(R.months===0)h=`<div class="fi-h1"><span class="eyebrow">Independência financeira</span><b class="fi-big good">Já lá estás</b><span>O que tens (${eur0(p.cap)}) chega para tirares ${eur0(T*p.swr/100/12)} por mês, mais do que gastas.</span></div>`;
  else if(R.months==null)h=`<div class="fi-h1"><span class="eyebrow">Ao ritmo de hoje</span><b class="fi-big bad">Não chegas antes dos 100</b><span>${p.save<=0?"Este mês não sobra dinheiro para juntar. ":""}Experimenta poupar mais em baixo ou gastar menos.</span></div>`;
  else h=`<div class="fi-h1"><span class="eyebrow">Podes deixar de trabalhar aos</span><b class="fi-big">${fiAgeTxt(R.age)}</b><span>por volta de ${y0+Math.floor((R.months+new Date().getMonth())/12)}, daqui a ${fiYM(R.months)}</span></div>`;
  const pr=Math.min(1,R.progress);
  $("#fiHero").innerHTML=h+(p.exp>0?`<div class="fi-prog"><div class="fi-pt"><span>Já tens <b>${pct(R.progress).replace(",0%","%")}</b> do teu número</span><span class="num">${eur0(p.cap)} de ${eur0(T)}</span></div><span class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pr*100)}" aria-label="Progresso até ao número FIRE"><i style="width:${pr*100}%;background:var(--accent)"></i></span></div>`:"");
  // indicadores
  const cs=FI.coast(p,66),tgtAge=Math.max(Math.ceil(p.age)+5,Math.min(R.age?Math.floor(R.age)-5:60,60)),need=FI.saveFor(p,tgtAge);
  const k=(c,lab,v,sub)=>`<div class="kc" style="--c:${c}"><span class="kh2"><b>${lab}</b></span><span class="kv num">${v}</span><small>${sub}</small></div>`;
  $("#fiKpis").innerHTML=p.exp>0?[
    k("var(--accent)","O teu número",eur0(T),`${eur0(p.exp*12)} por ano ÷ ${String(p.swr).replace(".",",")}%`),
    k("var(--warn)","Falta juntar",eur0(Math.max(0,T-p.cap)),R.months?`a ${eur0(p.save)} por mês + juros`:"nada"),
    k("var(--in)","Coast FIRE aos 66",eur0(cs),p.cap>=cs?"já tens: mesmo sem poupar mais, chegas lá aos 66":"o que precisavas de ter hoje para lá chegar aos 66 sem poupar mais"),
    k("#8a62d6",`Para parar aos ${tgtAge}`,need==null?"—":eur0(need)+"/mês",need==null?"":need<=p.save?"já poupas isso":`mais ${eur0(need-p.save)} por mês do que hoje`)].join(""):"";
  fiChart(p,R);fiWhat(p,R);
}
function fiChart(p,R){const el=$("#fiSvg");if(!p.exp){el.innerHTML="";$("#fiLeg").innerHTML="";$("#fiChartNote").textContent="";return}
  const sc=[{k:"lo",r:Math.max(0,p.ret-2),c:"var(--ink-2)",dash:"4 4",lab:"pessimista"},{k:"b",r:p.ret,c:"var(--accent)",dash:"",lab:"o teu cenário"},{k:"hi",r:p.ret+2,c:"var(--in)",dash:"4 4",lab:"otimista"}];
  const RS=sc.map(s=>Object.assign({},s,{R:s.k==="b"?R:FI.run(Object.assign({},p,{ret:s.r}))}));
  const lo=RS[0].R,endAge=Math.min(100,Math.max(p.age+15,Math.ceil((lo.age||R.age||p.age+35)+4)));
  const W=Math.max(280,el.clientWidth||600),H=260,L=58,Rr=12,Tt=12,B=26,gw=W-L-Rr,gh=H-Tt-B;
  const pts=RS.map(s=>s.R.series.filter(q=>q.age<=endAge+1e-9));const top=Math.max(R.target*1.15,Math.min(Math.max(...pts[1].map(q=>q.c)),R.target*2.2));
  const st0=top/4,mg=Math.pow(10,Math.floor(Math.log10(st0))),stp=[1,2,2.5,5,10].map(k=>k*mg).find(v=>v>=st0),maxC=stp*4;
  const x=a=>L+(a-p.age)/(endAge-p.age)*gw,yv=v=>Tt+gh-v/maxC*gh;
  let g=`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Evolução do capital até ${Math.round(endAge)} anos, com o número FIRE de ${eur0(R.target)}" class="fi-c"><defs><clipPath id="fiClip"><rect x="${L}" y="${Tt-4}" width="${gw+4}" height="${gh+4}"/></clipPath></defs>`;
  for(let i=0;i<=4;i++){const v=maxC*i/4;g+=`<line x1="${L}" x2="${W-Rr}" y1="${yv(v)}" y2="${yv(v)}" class="gl"/><text x="${L-8}" y="${yv(v)+4}" text-anchor="end">${v>=1e6?(v/1e6).toLocaleString("pt-PT",{maximumFractionDigits:2})+" M":Math.round(v/1e3)+" mil"}</text>`}
  const step=Math.max(1,Math.ceil((endAge-p.age)/8/5)*5);for(let a=Math.ceil(p.age/step)*step;a<=endAge;a+=step)g+=`<text x="${x(a)}" y="${H-6}" text-anchor="middle">${a}</text>`;
  g+=`<line x1="${L}" x2="${W-Rr}" y1="${yv(R.target)}" y2="${yv(R.target)}" class="tgt"/><text x="${L+6}" y="${yv(R.target)-6}" class="tgtl">número FIRE ${eur0(R.target)}</text>`;
  RS.forEach((s,i)=>{g+=`<path clip-path="url(#fiClip)" d="${pts[i].map((q,j)=>(j?"L":"M")+x(q.age).toFixed(1)+" "+yv(q.c).toFixed(1)).join("")}" fill="none" stroke="${s.c}" stroke-width="${s.k==="b"?2.6:1.6}" ${s.dash?`stroke-dasharray="${s.dash}"`:""}/>`});
  if(R.age!=null&&R.age<=endAge)g+=`<circle cx="${x(R.age)}" cy="${yv(R.target)}" r="5" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>`;
  g+=`<line class="fi-cur" x1="0" x2="0" y1="${Tt}" y2="${Tt+gh}" visibility="hidden"/><rect x="${L}" y="${Tt}" width="${gw}" height="${gh}" fill="transparent" class="fi-hit"/></svg><div class="fi-tt" hidden></div>`;
  el.innerHTML=g;S.fiCh={p,RS,pts,x,L,gw,endAge};
  $("#fiLeg").innerHTML=RS.map(s=>`<span><i class="dot" style="background:${s.c}"></i>${s.lab} ${String(s.r).replace(".",",")}%${s.R.age!=null?" · "+fiAgeTxt(s.R.age):" · depois dos 100"}</span>`).join("");
  $("#fiChartNote").textContent=`Linhas: o que tens hoje a crescer com o rendimento e a poupança de ${eur0(p.save)} por mês. Passa o dedo ou o rato por cima para ver cada idade.`}
function fiHover(e){const C=S.fiCh,el=$("#fiSvg");if(!C)return;const svg=el.querySelector("svg"),tt=el.querySelector(".fi-tt"),cur=el.querySelector(".fi-cur");if(!svg)return;
  const bb=svg.getBoundingClientRect(),vbW=svg.viewBox.baseVal.width,px=(e.clientX-bb.left)*vbW/bb.width;
  const a=Math.round(C.p.age+Math.max(0,Math.min(1,(px-C.L)/C.gw))*(C.endAge-C.p.age));
  const vals=C.RS.map((s,i)=>{const q=C.pts[i].reduce((b,q)=>Math.abs(q.age-a)<Math.abs(b.age-a)?q:b,C.pts[i][0]);return[s,q]});
  const X=C.x(vals[1][1].age);cur.setAttribute("x1",X);cur.setAttribute("x2",X);cur.setAttribute("visibility","visible");
  tt.innerHTML=`<b>Aos ${Math.floor(vals[1][1].age)} anos</b>`+vals.slice().reverse().map(([s,q])=>`<span><i class="dot" style="background:${s.c}"></i>${s.lab}<b class="num">${eur0(q.c)}</b></span>`).join("");
  tt.hidden=false;const left=X/vbW*bb.width;tt.style.left=Math.min(bb.width-tt.offsetWidth-4,Math.max(4,left+12))+"px"}
function fiOut(){const el=$("#fiSvg"),tt=el.querySelector(".fi-tt"),cur=el.querySelector(".fi-cur");if(tt)tt.hidden=true;if(cur)cur.setAttribute("visibility","hidden")}
function fiWhat(p,R){if(!p.exp){$("#fiTbl").innerHTML="";$("#fiExtraO").textContent="";return}const ex=+$("#fiExtra").value||0;
  const one=e=>FI.run(Object.assign({},p,{save:p.save+e}));const r=one(ex);
  const diff=R.months!=null&&r.months!=null?R.months-r.months:null;
  $("#fiExtraO").innerHTML=ex?`Mais <b>${eur0(ex)}</b> por mês: ${r.age!=null?`paras aos <b>${fiAgeTxt(r.age)}</b>`:"ainda não chegas antes dos 100"}${diff?`, <b class="good">${fiYM(diff)} mais cedo</b>`:R.months==null&&r.months!=null?", e passas a chegar lá":""}`:`Arrasta para juntar mais por mês ao que já poupas (${eur0(p.save)}).`;
  const rows=[0,100,250,500,1000].map(e=>{const q=one(e),dd=R.months!=null&&q.months!=null?R.months-q.months:null;
    return `<div role="row" class="${e===ex?"on":""}"><span role="cell">${e?"+ "+eur0(e):"Como hoje"}</span><span role="cell" class="num">${eur0(p.save+e)}</span><span role="cell"><b>${q.age!=null?fiAgeTxt(q.age):"depois dos 100"}</b></span><span role="cell" class="num muted">${e&&dd?"− "+fiYM(dd):e&&R.months==null&&q.months!=null?"passa a dar":"—"}</span></div>`}).join("");
  $("#fiTbl").innerHTML=`<div role="row" class="h"><span role="columnheader">Poupar mais</span><span role="columnheader">Por mês</span><span role="columnheader">Paras aos</span><span role="columnheader">Mais cedo</span></div>`+rows}
/* guardar: vazio = usar o histórico */
function fiSave(patch){const d=Object.assign({},S.items.get("fire")||{},{id:"fire",kind:"fire"},patch);for(const k in d)if(d[k]===null||d[k]==="")delete d[k];Store.put(d)}
$("#fiAskF").addEventListener("submit",e=>{e.preventDefault();const y=+$("#fiAskY").value,now=new Date().getFullYear();
  if(!(y>=now-100&&y<=now-14)){toast("Escreve o ano com 4 algarismos, por exemplo 1990.");$("#fiAskY").focus();return}fiSave({birth:y})});
$("#fiForm").addEventListener("submit",e=>e.preventDefault());
$("#fiForm").addEventListener("change",e=>{const t=e.target,m={fiBirth:"birth",fiExp:"exp",fiSave:"save",fiCap:"cap",fiRet:"ret",fiSwr:"swr"}[t.id];if(!m)return;
  const raw=t.value.trim();let v=raw?parseNum(raw):null;
  if(raw&&!isFinite(v)){toast("Escreve um número, por exemplo 1500.");return}
  if(m==="birth"){const now=new Date().getFullYear();if(!(v>=now-100&&v<=now-14)){toast("Escreve o ano com 4 algarismos, por exemplo 1990.");return}}
  if((m==="ret")&&v!=null&&(v<-5||v>15)){toast("Escolhe um rendimento entre −5% e 15%.");return}
  if(m==="swr"&&v!=null&&!(v>0&&v<=10)){toast("Escolhe uma taxa entre 0,5% e 10%.");return}
  if(m==="exp"&&v!=null&&v<0){toast("O valor não pode ser negativo.");return}
  setTimeout(()=>fiSave({[m]:v}),0)});
$("#fiForm").addEventListener("input",e=>{if(!["fiExp","fiSave","fiCap","fiRet","fiSwr"].includes(e.target.id))return;clearTimeout(S.fiT);S.fiT=setTimeout(()=>{
  // pré-visualização enquanto escreves, sem guardar
  const keep=S.items.get("fire"),tmp=Object.assign({},keep||{},{id:"fire",kind:"fire"});
  for(const [id,k] of [["fiExp","exp"],["fiSave","save"],["fiCap","cap"],["fiRet","ret"],["fiSwr","swr"]]){const v=$("#"+id).value.trim();if(v&&isFinite(parseNum(v)))tmp[k]=parseNum(v);else delete tmp[k]}
  S.items.set("fire",tmp);try{renderFire()}finally{if(keep)S.items.set("fire",keep);else S.items.delete("fire")}},150)});
$("#fiRetSeg").addEventListener("click",e=>{const b=e.target.closest("[data-fr]");if(b)fiSave({ret:+b.dataset.fr})});
$("#fiSwrSeg").addEventListener("click",e=>{const b=e.target.closest("[data-fs]");if(b)fiSave({swr:+b.dataset.fs})});
$("#fiReset").onclick=()=>{fiSave({exp:null,save:null,cap:null,ret:null,swr:null});toast("A usar o teu histórico")};
$("#fiExtra").addEventListener("input",()=>{const {p}=fiParams();if(p.age!=null)fiWhat(p,FI.run(p))});
$("#fiSvg").addEventListener("pointermove",fiHover);$("#fiSvg").addEventListener("pointerleave",fiOut);
