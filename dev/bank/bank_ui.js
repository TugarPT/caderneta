/* ---------- importar extrato do banco (interface; motor em BK) ---------- */
const PDFJS_SRC="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",PDFJS_WK="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
let pdfP=null;
function loadPdfJs(){if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  return pdfP=pdfP||new Promise((ok,ko)=>{const s=document.createElement("script");s.src=PDFJS_SRC;s.onload=()=>{if(!window.pdfjsLib)return ko(new Error("pdf"));pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS_WK;ok(pdfjsLib)};s.onerror=()=>{pdfP=null;ko(new Error("pdf"))};document.head.append(s)})}
/* PDF → linhas de texto (junta os bocados que estão à mesma altura) */
async function pdfText(buf){const lib=await loadPdfJs(),doc=await lib.getDocument({data:buf}).promise,out=[];
  for(let p=1;p<=doc.numPages;p++){const tc=await (await doc.getPage(p)).getTextContent(),L=[];
    for(const it of tc.items){if(!it.str||!it.str.trim())continue;const y=it.transform[5],x=it.transform[4];let l=L.find(l=>Math.abs(l.y-y)<3);if(!l)L.push(l={y,parts:[]});l.parts.push({x,s:it.str})}
    L.sort((a,b)=>b.y-a.y).forEach(l=>out.push(l.parts.sort((a,b)=>a.x-b.x).map(p=>p.s.trim()).join("   ")))}
  return out.join("\n")}

const BX={step:"src"};
const bxAccts=()=>accts().filter(a=>!a.demo);
const bxMapKey=cols=>"m:"+cols.map(c=>BK.norm(c)).join("|");
function bxMaps(){try{return JSON.parse(localStorage.getItem("caderneta.bxMap")||"{}")}catch(e){return{}}}
function bxLast(){try{return JSON.parse(localStorage.getItem("caderneta.bxLast")||"null")}catch(e){return null}}
function bxStep(s){BX.step=s;$("#bxSrc").hidden=s!=="src";$("#bxMap").hidden=s!=="map";$("#bxRev").hidden=s!=="rev";
  $("#bxTitle").textContent=s==="map"?"Que coluna é qual?":s==="rev"?"Confirmar movimentos":"Importar extrato do banco";
  const b=$("#bxDlg");if(b.open)b.querySelector(s==="src"?"#bxAcct":s==="map"?"#bxMapGo":"#bxGo").focus({preventScroll:true});$("#bxDlg form").scrollTop=0}
function bxErr(m){$("#bxErr").textContent=m||"";$("#bxErr").hidden=!m;$("#bxBusy").hidden=true}
function bxBusy(m){$("#bxBusy").hidden=!m;if(m)$("#bxBusy span").textContent=m;if(m)$("#bxErr").hidden=true}
function bxUndoShow(){const u=bxLast(),box=$("#bxUndoBox");if(!u||!u.added){box.hidden=true;return}
  const d=new Date(u.at),a=S.items.get(u.acct);
  $("#bxUndoTxt").textContent=`Última importação: ${u.nNew} ${u.nNew===1?"movimento novo":"movimentos novos"}${a?" em "+a.name:""}, ${d.toLocaleDateString("pt-PT")} às ${d.toLocaleTimeString("pt-PT",{hour:"2-digit",minute:"2-digit"})}.`;box.hidden=false}
function openBx(acctId){const L=bxAccts();
  let last="";try{last=localStorage.getItem("caderneta.bxAcct")||""}catch(e){}
  const pick=acctId||(L.some(a=>a.id===last)?last:L[0]&&L[0].id)||"";
  $("#bxAcct").innerHTML=L.map(a=>`<option value="${esc(a.id)}">${esc(a.name)}${a.inst&&a.inst!==a.name?" · "+esc(a.inst):""}</option>`).join("")+`<option value="">Sem conta (não ligar a nenhuma)</option>`;
  $("#bxAcct").value=pick;
  $("#bxPasteBox").hidden=true;$("#bxPasteBtn").setAttribute("aria-expanded","false");$("#bxText").value="";bxErr("");bxUndoShow();
  bxStep("src");if(!$("#bxDlg").open)$("#bxDlg").showModal();bxStep("src")}
$("#bxFileBtn").onclick=()=>$("#bxFile").click();
$("#bxPasteBtn").onclick=()=>{const o=$("#bxPasteBox").hidden;$("#bxPasteBox").hidden=!o;$("#bxPasteBtn").setAttribute("aria-expanded",String(o));if(o)$("#bxText").focus()};
$("#bxRead").onclick=()=>{const t=$("#bxText").value;if(!t.trim()){bxErr("Cola primeiro os movimentos na caixa.");return $("#bxText").focus()}bxFromText(t,"texto colado")};
$("#bxFile").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;bxErr("");BX.name=f.name;
  try{
    if(/\.pdf$/i.test(f.name)||f.type==="application/pdf"){bxBusy("A ler o PDF…");
      let t;try{t=await pdfText(await f.arrayBuffer())}catch(err){return bxErr(err&&err.message==="pdf"?"Não consegui carregar o leitor de PDF. Verifica a ligação à internet e tenta outra vez.":"Não consegui ler este PDF. Se for uma digitalização (imagem), exporta antes em Excel ou CSV.")}
      return bxFromText(t,f.name,true)}
    if(/\.(xlsx?|ods|xlsm)$/i.test(f.name)){bxBusy("A ler o Excel…");
      try{await loadXLSX()}catch(err){return bxErr("Não consegui carregar o leitor de Excel. Verifica a ligação à internet e tenta outra vez.")}
      const wb=XLSX.read(await f.arrayBuffer(),{type:"array"});
      let best=null;for(const n of wb.SheetNames){const r=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:""}).map(r=>r.map(c=>typeof c==="string"?c.trim():c)).filter(r=>r.some(c=>c!==""));if(!best||r.length>best.length)best=r}
      return bxFromRows(best||[],f.name)}
    bxBusy("A ler…");
    const buf=await f.arrayBuffer();let t=new TextDecoder("utf-8").decode(buf);
    if(t.includes("�"))t=new TextDecoder("windows-1252").decode(buf);
    bxFromText(t,f.name)
  }catch(err){bxErr("Não consegui ler este ficheiro. Experimenta exportar em CSV ou Excel, ou colar o texto.")}});
function bxFromText(t,name,isPdf){BX.name=name;
  const tr=isPdf?{rows:null}:BK.textRows(t);
  if(tr.rows){const D=BK.detect(tr.rows);if(D.map.date>=0&&(D.map.amt>=0||D.map.deb>=0||D.map.cred>=0))return bxFromRows(tr.rows,name,D)}
  const yrs=(t.match(/\b20\d\d\b/g)||[]).reduce((m,y)=>(m[y]=(m[y]||0)+1,m),{}),yr=+Object.keys(yrs).sort((a,b)=>yrs[b]-yrs[a])[0]||new Date().getFullYear();
  const list=BK.lines(t,yr);
  if(!list.length){if(tr.rows)return bxFromRows(tr.rows,name);
    return bxErr(isPdf?"Não encontrei movimentos neste PDF. Experimenta exportar o extrato em Excel ou CSV.":"Não encontrei movimentos. Cada linha precisa de ter a data, a descrição e o valor.")}
  BX.rows=null;BX.list=list;bxBusy("");bxReview()}
function bxFromRows(rows,name,D){BX.name=name;
  if(!rows.length)return bxErr("O ficheiro está vazio.");
  D=D||BK.detect(rows);BX.rows=rows;BX.head=D.head;BX.cols=D.cols;BX.width=D.width;
  const saved=bxMaps()[bxMapKey(D.cols)];BX.map=Object.assign({},D.map,saved||{});
  bxBusy("");
  const X=BK.extract(rows,BX.head,BX.map),okMap=BX.map.date>=0&&(BX.map.amt>=0||BX.map.deb>=0||BX.map.cred>=0);
  if(okMap&&X.list.length&&(saved||X.bad<=Math.max(2,X.list.length*.2))){BX.list=X.list;BX.skipped=X.skipped;return bxReview()}
  bxMapUI()}
/* ---- passo 2: colunas ---- */
const BX_F=[["date","Data","obrigatória"],["desc","Descrição",""],["amt","Valor (com sinal)","ou Débito + Crédito"],["deb","Débito (saídas)",""],["cred","Crédito (entradas)",""],["bal","Saldo","opcional"],["fee","Comissão","opcional"]];
function bxMapUI(){const C=BX.cols,m=BX.map,smp=(i)=>{const r=BX.rows.slice(BX.head+1).find(r=>r[i]!==""&&r[i]!=null);return r?String(r[i]).slice(0,24):""};
  const opts=k=>`<option value="-1">—</option>`+C.map((c,i)=>`<option value="${i}"${m[k]===i?" selected":""}>${esc(c)}${smp(i)&&BX.head>=0?"":" ("+esc(smp(i))+")"}</option>`).join("");
  $("#bxMapGrid").innerHTML=BX_F.map(([k,l,h])=>`<label>${l}${h?` <span class="muted" style="font-weight:500">(${h})</span>`:""}<select data-bxm="${k}">${opts(k)}</select></label>`).join("")+
    `<label>Formato da data<select data-bxm="fmt"><option value="dmy"${m.fmt!=="mdy"?" selected":""}>dia/mês/ano</option><option value="mdy"${m.fmt==="mdy"?" selected":""}>mês/dia/ano</option></select></label>`;
  $("#bxInv").checked=!!m.inv;bxStep("map");bxPrev()}
function bxPrev(){const m=BX.map;
  if(m.date<0||(m.amt<0&&m.deb<0&&m.cred<0)){$("#bxPrev").innerHTML=`<p>Escolhe pelo menos a coluna da data e a do valor (ou as de débito e crédito).</p>`;$("#bxMapGo").disabled=true;return}
  const X=BK.extract(BX.rows,BX.head,m),L=X.list.slice(0,8);
  $("#bxMapGo").disabled=!X.list.length;
  $("#bxPrev").innerHTML=L.length?`<table><thead><tr><th>Data</th><th>Descrição</th><th style="text-align:right">Valor</th>${m.bal>=0?'<th style="text-align:right">Saldo</th>':""}</tr></thead><tbody>${L.map(e=>`<tr><td>${e.date.split("-").reverse().join("/")}</td><td class="d">${esc(e.desc)}</td><td class="n ${e.amt>0?"in":"out"}">${e.amt>0?"+":"−"}${eur(Math.abs(e.amt))}</td>${m.bal>=0?`<td class="n">${e.bal!=null?eur(e.bal):""}</td>`:""}</tr>`).join("")}</tbody></table><p>${X.list.length} ${X.list.length===1?"movimento":"movimentos"} reconhecidos${X.bad?`, ${X.bad} ${X.bad===1?"linha ignorada":"linhas ignoradas"} (sem data ou valor)`:""}${X.skipped?`, ${X.skipped} sem efeito (anulados, pendentes ou a zero)`:""}.</p>`
    :`<p>Com estas colunas não sai nenhum movimento. Confere a coluna da data e a do valor.</p>`}
$("#bxMap").addEventListener("change",e=>{const k=e.target.dataset.bxm;if(k)BX.map[k]=k==="fmt"?e.target.value:+e.target.value;
  if(e.target.id==="bxInv")BX.map.inv=e.target.checked;
  if(k==="amt"&&BX.map.amt>=0){BX.map.deb=BX.map.cred=-1;bxMapUI()}else if((k==="deb"||k==="cred")&&BX.map[k]>=0&&BX.map.amt>=0){BX.map.amt=-1;bxMapUI()}else bxPrev()});
$("#bxMapGo").onclick=()=>{const X=BK.extract(BX.rows,BX.head,BX.map);if(!X.list.length)return;
  const all=bxMaps();all[bxMapKey(BX.cols)]=BX.map;try{localStorage.setItem("caderneta.bxMap",JSON.stringify(all))}catch(e){}
  BX.list=X.list;BX.skipped=X.skipped;bxReview()};
$("#bxCols").onclick=()=>{if(BX.rows)bxMapUI()};
$("#bxDlg").addEventListener("click",e=>{if(e.target.closest("[data-bxback]"))bxStep(BX.step==="rev"&&BX.rows&&BX.cameFromMap?"map":"src")});
/* ---- passo 3: rever ---- */
const bxDay=d=>`<b>${+d.slice(8)}</b>${MSHORT[+d.slice(5,7)-1]}${d.slice(0,4)!==String(new Date().getFullYear())?" "+d.slice(2,4):""}`;
const bxDs=d=>d?d.split("-").reverse().slice(0,2).join("/"):"";
function bxCats(){return{out:OUT_CATS.map(c=>c[0]),in:IN_CATS.map(c=>c[0])}}
function bxReview(){BX.cameFromMap=!$("#bxMap").hidden;
  const A=$("#bxAcct").value||"";BX.acct=A;try{if(A)localStorage.setItem("caderneta.bxAcct",A)}catch(e){}
  const items=[...S.items.values()].filter(o=>o.kind==="tx"||o.kind==="xfer");
  BK.keys(BX.list,A);BK.match(BX.list,items,A);
  const H=BK.catHistory(items),C=bxCats(),others=bxAccts().filter(a=>a.id!==A);
  for(const e of BX.list){e.type=e.amt>0?"in":"out";e.cat=BK.guessCat(e,H,C);e.nice=BK.pretty(e.desc);e.sub=undefined;
    /* regras automáticas de categoria (Definições), se existirem, mandam */
    if(typeof crFind==="function"){const r=crFind(e.desc,e.type)||crFind(e.nice,e.type);if(r){e.cat=r.cat;if(r.sub)e.sub=r.sub}}
    if(e.st==="dup")e.act="dup";else if(e.link&&(e.st==="same"||e.def==="link"))e.act="link:"+e.link;
    else{const n=" "+BK.norm(e.desc)+" ",o=others.find(a=>[a.name,a.inst].some(x=>{const w=BK.norm(x);return w.length>=4&&!/^(banco|conta|contas|poupanca|dinheiro|cartao|credito|debito|principal|ordem)$/.test(w)&&n.includes(" "+w+" ")}));let x=o?o.id:null;
      /* levantamento no multibanco: vai para a conta "Dinheiro", se houver */
      if(!x&&e.type==="out"&&/^\s*(atm|levantamento)\b/.test(BK.norm(e.desc))){const c=others.find(a=>a.type==="Dinheiro");if(c)x=c.id}
      /* "Carregamento com cartão *1234": o cartão de débito de outra conta */
      const l4=/\*(\d{4})\b/.exec(e.desc);if(!x&&l4&&A){const k=cards().find(c=>c.last4===l4[1]&&c.acct&&c.acct!==A);if(k)x=k.acct}
      e.act=x?"xf:"+x:"new"}}
  BX.end=BK.endBalance(BX.list);
  BX.list.sort((a,b)=>b.date.localeCompare(a.date)||b.row-a.row);
  const nm=BX.list.filter(e=>e.st==="maybe").length;BX.filt=nm?"maybe":"all";
  bxStep("rev");bxRenderRev()}
function bxTxt(o){if(!o)return"";if(o.kind==="xfer"){const f=S.items.get(o.from),t=S.items.get(o.to);return`transferência ${f?f.name:"?"} → ${t?t.name:"?"} · ${bxDs(o.date)} · ${eur(o.amount)}`}
  const a=o.acct&&S.items.get(o.acct);return`“${o.desc||o.cat}” · ${bxDs(o.date)} · ${eur(o.amount)}${a?" · "+a.name:""}`}
function bxRow(e,k){const o=e.link&&S.items.get(e.link),C=bxCats()[e.type],act=e.act;
  let msg="";
  if(e.st==="dup")msg="Já importado antes";
  else if(act.startsWith("link:")){const c=S.items.get(act.slice(5)),p=e.cands.find(x=>x.id===act.slice(5));msg=`${e.st==="maybe"?"Parece o mesmo que":"✓ Já registado:"} ${bxTxt(c)}${p&&!p.exact?" (valor do banco: "+eur(Math.abs(e.amt))+")":""}`}
  else if(e.st==="maybe"&&o)msg=`Talvez já esteja registado: ${bxTxt(o)}`;
  else if(act.startsWith("xf:")){const a=S.items.get(act.slice(3));msg=`Entra como transferência ${e.type==="out"?"para":"de"} ${a?a.name:"outra conta"}`}
  const st=e.st==="dup"?"dup":e.st==="maybe"?"maybe":act.startsWith("link:")?"same":"new";
  const opt=(v,l)=>`<option value="${esc(v)}"${act===v?" selected":""}>${esc(l)}</option>`;
  const ctl=e.st==="dup"?"":`<div class="bx-ctl"><select data-bxa="${k}" aria-label="O que fazer com ${esc(e.nice)}">
      ${opt("new","Novo movimento")}
      ${e.cands.map(c=>opt("link:"+c.id,"É o mesmo que "+bxTxt(S.items.get(c.id)))).join("")}
      ${BX.acct?bxAccts().filter(a=>a.id!==BX.acct).map(a=>opt("xf:"+a.id,`Transferência ${e.type==="out"?"para":"de"} ${a.name}`)).join(""):""}
      ${opt("skip","Ignorar esta linha")}</select>
    ${act==="new"?`<select data-bxc="${k}" aria-label="Categoria">${C.map(c=>`<option${c===e.cat?" selected":""}>${esc(c)}</option>`).join("")}</select>`:""}</div>`;
  return`<div class="bx-row st-${st}${act==="skip"?" off":""}"><span class="bx-d">${bxDay(e.date)}</span>
    <span class="bx-t"><b>${esc(e.nice)}</b>${e.nice!==e.desc?`<small>${esc(e.desc)}</small>`:""}${msg?`<small class="bx-m">${esc(msg)}</small>`:""}</span>
    <span class="bx-a ${e.type}">${e.type==="in"?"+":"−"}${eur(Math.abs(e.amt))}</span>${ctl}</div>`}
const bxSame=e=>BX.list.filter(o=>o!==e&&o.st!=="dup"&&o.type===e.type&&BK.norm(o.nice)===BK.norm(e.nice));
function bxGroups(){const L=BX.list;return{
  new:L.filter(e=>e.st!=="dup"&&e.st!=="maybe"&&(e.act==="new"||e.act.startsWith("xf:"))),
  same:L.filter(e=>e.st!=="dup"&&e.st!=="maybe"&&e.act.startsWith("link:")),
  maybe:L.filter(e=>e.st==="maybe"),
  dup:L.filter(e=>e.st==="dup"),
  skip:L.filter(e=>e.act==="skip")}}
function bxRenderRev(){const G=bxGroups(),L=BX.list;
  const K=(c,n,l)=>`<div class="bx-k ${c}"><b>${n}</b><span>${l}</span></div>`;
  $("#bxSum").innerHTML=K("new",G.new.length,G.new.length===1?"novo":"novos")+K("same",G.same.length,"já estavam registados")+K("maybe",G.maybe.length,"a confirmar")+K("dup",G.dup.length,"já importados antes");
  const F=[["all","Todos",L.length-G.dup.length],["new","Novos",G.new.length],["same","Já registados",G.same.length],["maybe","A confirmar",G.maybe.length],["dup","Importados antes",G.dup.length]].filter(f=>f[0]==="all"||f[2]);
  if(!F.some(f=>f[0]===BX.filt))BX.filt="all";
  $("#bxFilt").innerHTML=F.map(([v,l,n])=>`<button type="button" data-bxf="${v}" aria-pressed="${BX.filt===v}">${l} ${n}</button>`).join("");
  const show=BX.filt==="all"?L.filter(e=>e.st!=="dup"):G[BX.filt];
  $("#bxList").innerHTML=show.length?show.map(e=>bxRow(e,L.indexOf(e))).join(""):`<div class="bx-empty">${L.length?"Nada aqui.":"O extrato não tem movimentos."}</div>`;
  bxRenderFoot()}
/* plano: documentos a gravar */
function bxPlan(){const A=BX.acct,a=A&&S.items.get(A),now=Date.now(),fix=$("#bxFix").checked,put=new Map(),added=[];
  const atFor=d=>a&&a.baseDate&&d<a.baseDate?Math.max(0,(a.baseAt||1)-1):now;
  let diffN=0;
  for(const e of BX.list){const A2=Math.abs(e.amt);
    if(e.act==="new"){const o={id:newId("t"),kind:"tx",type:e.type,amount:A2,desc:e.nice,cat:e.cat,date:e.date,acct:A||undefined,at:atFor(e.date),bk:e.key,bdesc:e.desc.slice(0,120),src:"bank"};if(e.sub)o.sub=e.sub;if(!o.acct)delete o.acct;put.set(o.id,o);added.push(o.id)}
    else if(e.act.startsWith("xf:")){const B=e.act.slice(3),o={id:newId("x"),kind:"xfer",from:e.type==="out"?A:B,to:e.type==="out"?B:A,amount:A2,date:e.date,note:e.nice,at:atFor(e.date),bks:[e.key]};put.set(o.id,o);added.push(o.id)}
    else if(e.act.startsWith("link:")){const id=e.act.slice(5),c=put.get(id)||Object.assign({},S.items.get(id));if(!c.id)continue;
      if(c.kind==="xfer")c.bks=[...(c.bks||[]),e.key];
      else{c.bk=e.key;c.bdesc=e.desc.slice(0,120);if(!c.acct&&A)c.acct=A;if(Math.abs((+c.amount||0)-A2)>.005){diffN++;if(fix)c.amount=A2}}
      put.set(id,c)}}
  return{objs:[...put.values()],added,diffN}}
/* saldo depois de importar, calculado numa cópia */
function bxSim(objs){const A=BX.acct,keep=S.items;if(!A)return null;
  const M=new Map(keep);objs.forEach(o=>M.set(o.id,o));S.items=M;
  try{const a=M.get(A),bal=acctBal(a,txs()),E=BX.end;let after=0;
    if(E){const cnt=x=>x.at?x.at>(a.baseAt||0):(x.date||"")>(a.baseDate||"");
      after=txs().filter(t=>t.acct===A&&t.date>E.date&&cnt(t)).reduce((s,t)=>s+(t.type==="in"?+t.amount:-t.amount),0)
        +xfers().filter(x=>(x.from===A||x.to===A)&&x.date>E.date&&(x.at||0)>(a.baseAt||0)).reduce((s,x)=>s+(x.to===A?+x.amount:-x.amount),0)}
    return{bal,target:E?Math.round((E.bal+after)*100)/100:null,after}}finally{S.items=keep}}
function bxRenderFoot(){const P=bxPlan(),G=bxGroups(),A=BX.acct,a=A&&S.items.get(A);
  const nNew=P.added.length,nLink=BX.list.filter(e=>e.st!=="dup"&&e.act.startsWith("link:")).length,parts=[];
  if(nNew)parts.push(`importar ${nNew} ${nNew===1?"novo":"novos"}`);if(nLink)parts.push(`ligar ${nLink} já ${nLink===1?"registado":"registados"}`);
  $("#bxGo").textContent=parts.length?cap(parts.join(" e ")):"Nada para importar";$("#bxGo").disabled=!parts.length;
  $("#bxFixL").hidden=!P.diffN;$("#bxFixTxt").textContent=`Corrigir ${P.diffN===1?"o valor de 1 movimento que registaste":`os valores de ${P.diffN} movimentos que registaste`} para o valor do banco`;
  const box=$("#bxBal"),E=BX.end;box.innerHTML="";BX.adj=0;
  if(!a)return;
  const sim=bxSim(P.objs);if(!sim)return;
  if(!E){box.innerHTML=`<div class="bx-bal"><span>Saldo de ${esc(a.name)} depois de importar<b>${eur(sim.bal)}</b></span><p>O extrato não traz a coluna do saldo, por isso não dá para conferir. Compara com o saldo que vês no banco.</p></div>`;return}
  const pre=a.baseDate&&a.baseDate>E.date;
  const d=Math.round((sim.target-sim.bal)*100)/100,ok=Math.abs(d)<.01;
  BX.adj=!pre&&!ok?d:0;
  box.innerHTML=`<div class="bx-bal"><span>Saldo no banco a ${bxDs(E.date)}<b>${eur(E.bal)}</b></span><span>${sim.after?"Na Caderneta hoje":"Na Caderneta depois de importar"}<b>${eur(sim.bal)}</b></span><span>Diferença<b class="${ok?"ok":"bad"}">${ok?"✓ certo":eur(d)}</b></span>
    ${pre?`<p>Acertaste o saldo desta conta a ${bxDs(a.baseDate)}, depois do fim do extrato, por isso esse saldo manda.</p>`:ok?`<p>Bate certo com o banco.</p>`:`<p>${sim.after?`O banco diz ${eur(E.bal)} a ${bxDs(E.date)}; somando o que registaste depois (${eur(sim.after)}) a conta devia ter ${eur(sim.target)}. `:""}Pode faltar algum movimento antigo ou o saldo inicial estar diferente.</p>
      <label class="chk" style="grid-column:1/-1"><input type="checkbox" id="bxAdj" ${BX.adjOn!==false?"checked":""}>Acertar o saldo de ${esc(a.name)} para ${eur(sim.target)}</label>`}</div>`}
$("#bxRev").addEventListener("change",e=>{const t=e.target,k=t.dataset.bxa,c=t.dataset.bxc;
  if(k!=null){const e=BX.list[+k],v=t.value;e.act=v;
    /* a mesma escolha passa para as outras linhas com o mesmo nome (menos as já ligadas a um movimento teu) */
    let n=0;if(!v.startsWith("link:"))for(const o of bxSame(e))if(!o.act.startsWith("link:")){o.act=v;if(v==="new"&&e.cat)o.cat=e.cat;n++}
    const y=$("#bxList").scrollTop;bxRenderRev();$("#bxList").scrollTop=y;const s=$(`[data-bxa="${k}"]`);if(s)s.focus();if(n)toast(`Mudado também em ${n} ${n===1?"linha igual":"linhas iguais"}`)}
  else if(c!=null){const e=BX.list[+c];e.cat=t.value;e.sub=undefined;let n=0;
    for(const o of bxSame(e)){o.cat=t.value;o.sub=undefined;n++}
    if(n){const y=$("#bxList").scrollTop;bxRenderRev();$("#bxList").scrollTop=y;const s=$(`[data-bxc="${c}"]`);if(s)s.focus();toast(`Categoria mudada também em ${n} ${n===1?"linha igual":"linhas iguais"}`)}}
  else if(t.id==="bxFix")bxRenderFoot();
  else if(t.id==="bxAdj")BX.adjOn=t.checked});
$("#bxFilt").addEventListener("click",e=>{const b=e.target.closest("[data-bxf]");if(!b)return;BX.filt=b.dataset.bxf;bxRenderRev();$("#bxList").scrollTop=0});
$("#bxGo").onclick=()=>{const P=bxPlan();if(!P.objs.length&&!BX.adj)return;
  const A=BX.acct,a=A&&S.items.get(A),prev=P.objs.filter(o=>S.items.has(o.id)).map(o=>S.items.get(o.id)),objs=P.objs.slice();
  const adjOn=$("#bxAdj")&&$("#bxAdj").checked;
  if(a&&BX.adj&&adjOn){prev.push(a);objs.push(Object.assign({},a,{base:Math.round(((+a.base||0)+BX.adj)*100)/100}))}
  try{localStorage.setItem("caderneta.bxLast",JSON.stringify({at:Date.now(),acct:A,nNew:P.added.length,added:P.added,prev}))}catch(e){}
  Store.putMany(objs);
  const nL=P.objs.length-P.added.length;
  $("#bxDlg").close();BX.list=null;
  const newest=objs.filter(o=>o.kind==="tx"&&P.added.includes(o.id)).map(o=>o.date).sort().pop();
  if(newest&&S.tab==="movimentos"&&newest.slice(0,7)!==S.month){S.month=newest.slice(0,7);render()}
  toast(`Extrato importado: ${P.added.length} ${P.added.length===1?"movimento novo":"movimentos novos"}${nL?`, ${nL} já ${nL===1?"registado ficou ligado":"registados ficaram ligados"} ao banco`:""}${a&&BX.adj&&adjOn?", saldo acertado":""}.`)};
$("#bxUndo").onclick=()=>{const u=bxLast();if(!u)return;
  const b=$("#bxUndo");if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Carrega outra vez para desfazer";setTimeout(()=>{delete b.dataset.sure;b.textContent="Desfazer"},4000);return}
  delete b.dataset.sure;b.textContent="Desfazer";
  const dels=u.added.filter(id=>S.items.has(id));if(dels.length)Store.delMany(dels);if(u.prev&&u.prev.length)Store.putMany(u.prev);
  try{localStorage.removeItem("caderneta.bxLast")}catch(e){}bxUndoShow();toast("Importação desfeita: tudo voltou ao que estava antes.")};
document.addEventListener("click",e=>{const b=e.target.closest("[data-bxnew]");if(b)openBx(b.dataset.bxnew||"")});
