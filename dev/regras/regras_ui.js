/* ---------- regras automáticas + subcategorias (interface; motor em CR) ---------- */
/* só declarações de função: isto corre antes de Store.init() e render() pode chamar estas funções logo no arranque */
function crRules(){return [...S.items.values()].filter(o=>o.kind==="crule")}
function scDocs(){return [...S.items.values()].filter(o=>o.kind==="subcat")}
function crSubs(type,parent){if(!CR)return[];return CR.subsOf(scDocs(),type,parent)}
function crCats(type){return (type==="in"?IN_CATS:OUT_CATS).map(c=>c[0])}
function crTxs(){const all=txs(),real=all.filter(t=>!t.demo);return real.length?real:all}
function crFind(desc,type){if(!CR)return null;const r=CR.find(crRules(),desc,type);return r&&crCats(type).includes(r.cat)?r:null}
function crLabel(cat,sub){return esc(cat)+(sub?' <span class="cr-sub">› '+esc(sub)+"</span>":"")}
var CR_IC='<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/></svg>';

/* --- formulário de movimento: escolher subcategoria --- */
function subPickRender(){const el=$("#subPick");if(!el||!CR)return;const type=S.txType,cat=$("#txCat").value,L=crSubs(type,cat);
  if(S.txSub&&!L.includes(S.txSub))S.txSub="";S.txSub=S.txSub||"";
  const b=(v,l)=>`<button type="button" role="radio" aria-checked="${S.txSub===v}" class="${S.txSub===v?"on":""}" data-cspick="${esc(v)}">${esc(l)}</button>`;
  el.innerHTML=(L.length?b("","Nenhuma")+L.map(s=>b(s,s)).join(""):"")+(S.subNew?`<span class="subnew"><input id="subNewIn" maxlength="24" placeholder="Ex.: Luz" aria-label="Nome da nova subcategoria de ${esc(cat)}" autocomplete="off"><button type="button" class="ok" data-csok>Criar</button><button type="button" data-csx aria-label="Cancelar">×</button></span>`
    :`<button type="button" class="add" data-csnew>+ ${L.length?"Nova":"Subcategoria de "+esc(cat)}</button>`);
  $("#subL").classList.toggle("empty",!L.length&&!S.subNew);
  if(S.subNew){const i=$("#subNewIn");if(i)i.focus()}}
function subAdd(type,parent,name){name=String(name||"").trim().replace(/\s+/g," ").slice(0,24);
  if(!name){toast("Escreve o nome da subcategoria.");return null}
  const ex=crSubs(type,parent).find(s=>CR.norm(s)===CR.norm(name));if(ex)return ex;
  Store.put({id:newId("sc"),kind:"subcat",type,parent,name});return name}
$("#subPick").addEventListener("click",e=>{const t=e.target;
  if(t.closest("[data-csnew]")){S.subNew=true;subPickRender();return}
  if(t.closest("[data-csx]")){S.subNew=false;subPickRender();return}
  if(t.closest("[data-csok]")){const n=subAdd(S.txType,$("#txCat").value,$("#subNewIn").value);if(n){S.subNew=false;S.txSub=n;subPickRender();toast("Subcategoria criada: "+$("#txCat").value+" › "+n)}return}
  const b=t.closest("[data-cspick]");if(b){S.txSub=b.dataset.cspick;subPickRender()}});
$("#subPick").addEventListener("keydown",e=>{if(e.target.id!=="subNewIn")return;
  if(e.key==="Enter"){e.preventDefault();$("#subPick [data-csok]").click()}else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();S.subNew=false;subPickRender()}});
$("#catPick").addEventListener("click",e=>{if(!e.target.closest("[data-cat]"))return;S.catManual=true;S.txSub="";S.subNew=false;S.crAuto=null;$("#crHint").hidden=true;subPickRender()});
document.querySelector(".seg").addEventListener("click",e=>{if(!e.target.closest("button"))return;S.crAuto=null;S.catManual=false;$("#crHint").hidden=true;crAuto()});

/* --- formulário: a regra escolhe a categoria enquanto escreves --- */
function crAuto(){if(S.editTx||S.catManual)return;const d=$("#txDesc").value.trim(),r=d?crFind(d,S.txType):null;
  if(!r){if(S.crAuto){S.crAuto=null;$("#crHint").hidden=true}return}
  if(S.crAuto===r.id)return;S.crAuto=r.id;S.txSub=r.sub||"";setTxType(S.txType,r.cat);
  $("#crHint").innerHTML=`${CR_IC}<span>Regra «${esc(r.match)}» → <b>${crLabel(r.cat,S.txSub)}</b></span><button type="button" class="linkbtn" data-crgo="${esc(r.id)}">Ver regra</button>`;$("#crHint").hidden=false}
$("#txDesc").addEventListener("input",()=>{clearTimeout(S.crT);S.crT=setTimeout(crAuto,180);$("#crSug").hidden=true});
document.addEventListener("click",e=>{const g=e.target.closest("[data-crgo]");if(g){const r=S.items.get(g.dataset.crgo);if(r)crOpen(r)}});
/* depois de guardar: propõe uma regra quando escolheste a categoria à mão */
function crAfterSave(o){$("#crSug").hidden=true;if(!o.desc||!S.catManual)return;
  const k=CR.key(o.desc)||CR.norm(o.desc).split(" ").slice(0,2).join(" ");if(k.length<3)return;
  const r=crFind(o.desc,o.type);if(r&&r.cat===o.cat&&(r.sub||"")===(o.sub||""))return;
  S.crSugO=r?Object.assign({},r,{cat:o.cat,sub:o.sub||""}):{match:k,type:o.type,cat:o.cat,sub:o.sub||""};
  $("#crSug").innerHTML=`${CR_IC}<span>${r?`A regra «${esc(r.match)}» diz ${crLabel(r.cat,r.sub)}. Passar a usar <b>${crLabel(o.cat,o.sub)}</b>?`:`Usar sempre <b>${crLabel(o.cat,o.sub)}</b> quando a descrição tiver «${esc(k)}»?`}</span>
    <span class="acts"><button type="button" class="btn primary" data-crsugok>${r?"Mudar regra":"Criar regra"}</button><button type="button" class="btn ghost" data-crsugx>Agora não</button></span>`;
  $("#crSug").hidden=false;clearTimeout(S.crSugT);S.crSugT=setTimeout(()=>{if(!$("#crSug").contains(document.activeElement))$("#crSug").hidden=true},15000)}
$("#crSug").addEventListener("click",e=>{if(e.target.closest("[data-crsugx]")){$("#crSug").hidden=true;return}
  if(e.target.closest("[data-crsugok]")){$("#crSug").hidden=true;crOpen(S.crSugO)}});

/* --- Definições: lista de regras e sugestões --- */
function renderCR(){if(!$("#crList"))return;const R=CR.sorted(crRules()).sort((a,b)=>a.match.localeCompare(b.match,"pt")),T=crTxs();
  $("#crCount").textContent=R.length?R.length+(R.length===1?" regra":" regras"):"";
  $("#crList").innerHTML=R.length?R.map(r=>{const n=CR.affected(r,T).length;
    return `<button type="button" class="cr-row" data-cr="${esc(r.id)}"><span class="cr-m">«${esc(r.match)}»</span><span class="cr-ar" aria-hidden="true">→</span>${catTile(r.type==="in"?"in":"out",r.cat)}<span class="cr-c"><b>${crLabel(r.cat,r.sub)}</b><small>${r.type==="in"?"receitas":r.type==="any"?"despesas e receitas":"despesas"} · ${n?n+(n===1?" movimento":" movimentos"):"ainda nenhum movimento"}</small></span><span class="cr-ed" aria-hidden="true">›</span></button>`}).join("")
    :`<div class="cr-empty"><b>Ainda não tens regras.</b><span>Exemplo: «continente» → Supermercado. Também podes criar uma a partir de um movimento: escolhe a categoria à mão e a app pergunta se queres guardar como regra.</span></div>`;
  const G=CR.suggest(T,crRules(),3).filter(g=>crCats(g.type).includes(g.cat)).slice(0,5);S.crSugL=G;
  $("#crSugg").innerHTML=G.length?`<p class="cr-sgh">Sugestões a partir do que já registaste</p>`+G.map((g,i)=>`<div class="cr-sg">${catTile(g.type,g.cat)}<span><b>«${esc(g.match)}» → ${crLabel(g.cat,g.sub)}</b><small>${g.n} movimentos com esta categoria</small></span><button type="button" class="btn" data-crs="${i}">Criar</button></div>`).join(""):"";
  renderSC()}
$("#crList").addEventListener("click",e=>{const b=e.target.closest("[data-cr]");if(b)crOpen(S.items.get(b.dataset.cr))});
$("#crSugg").addEventListener("click",e=>{const b=e.target.closest("[data-crs]");if(b)crOpen(Object.assign({},S.crSugL[+b.dataset.crs]))});
$("#crNew").onclick=()=>crOpen(null);

/* --- janela da regra --- */
function crOpen(r){r=r||{};S.crEdit=r.id&&S.items.get(r.id)?r.id:null;S.crT=r.type==="in"?"in":"out";
  $("#crTitle").textContent=S.crEdit?"Editar regra":"Nova regra";$("#crMatch").value=r.match||"";$("#crDel").hidden=!S.crEdit;$("#crDel").textContent="Apagar";delete $("#crDel").dataset.sure;
  crFillCats(r.cat,r.sub);$("#crApply").checked=!S.crEdit;crPrev();$("#crDlg").showModal();if(!r.match)$("#crMatch").focus()}
function crFillCats(cat,sub){const L=crCats(S.crT);if(!L.includes(cat))cat=S.crT==="in"?L[0]:(L.includes("Supermercado")?"Supermercado":L[0]);
  document.querySelectorAll("#crType [data-crt]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.crt===S.crT)));
  $("#crCat").innerHTML=L.map(c=>`<option${c===cat?" selected":""}>${esc(c)}</option>`).join("");crFillSub(sub)}
function crFillSub(sub){const L=crSubs(S.crT,$("#crCat").value);if(!L.includes(sub))sub="";
  $("#crSub").innerHTML=`<option value="">Nenhuma</option>`+L.map(s=>`<option${s===sub?" selected":""}>${esc(s)}</option>`).join("")}
function crRuleNow(){return{id:S.crEdit||"",kind:"crule",match:$("#crMatch").value.trim().replace(/\s+/g," "),type:S.crT,cat:$("#crCat").value,sub:$("#crSub").value}}
function crPrev(){const r=crRuleNow(),ok=CR.norm(r.match).length>=2,T=txs(),A=ok?CR.affected(r,T):[],C=ok?CR.changes(r,T):[];
  $("#crPrev").innerHTML=!ok?`<p class="muted">Escreve uma palavra que apareça na descrição (ou no extrato do banco). Não importa maiúsculas nem acentos.</p>`
    :!A.length?`<p class="muted">Ainda não há movimentos com «${esc(r.match)}». A regra vale para os próximos.</p>`
    :`<p><b>${A.length}</b> ${A.length===1?"movimento já registado tem":"movimentos já registados têm"} «${esc(r.match)}»${C.length?`, ${C.length===A.length?"todos":C.length} noutra categoria`:", todos já nesta categoria"}.</p>`+
      (C.length?`<ul>${C.slice(0,4).map(t=>`<li><span>${esc(t.desc||t.cat)}</span><small>${dshort(t.date)} · ${crLabel(t.cat,t.sub)} → ${crLabel(r.cat,r.sub)}</small><b class="num">${eur(t.amount)}</b></li>`).join("")}${C.length>4?`<li class="more">e mais ${C.length-4}</li>`:""}</ul>`:"");
  $("#crApplyL").hidden=!C.length;$("#crApplyT").textContent=C.length===1?"Mudar também este movimento":`Mudar também estes ${C.length} movimentos`}
$("#crMatch").addEventListener("input",crPrev);
$("#crType").addEventListener("click",e=>{const b=e.target.closest("[data-crt]");if(!b)return;S.crT=b.dataset.crt;crFillCats($("#crCat").value,$("#crSub").value);crPrev()});
$("#crCat").addEventListener("change",()=>{crFillSub("");crPrev()});
$("#crSub").addEventListener("change",crPrev);
$("#crForm").addEventListener("submit",e=>{e.preventDefault();const r=crRuleNow();
  if(CR.norm(r.match).length<2){toast("Escreve pelo menos 2 letras, por exemplo «continente».");$("#crMatch").focus();return}
  const dup=crRules().find(x=>x.id!==S.crEdit&&x.type===r.type&&CR.norm(x.match)===CR.norm(r.match));
  if(dup){toast(`Já tens uma regra para «${dup.match}». Abre-a para a mudar.`);return}
  const prev=S.crEdit&&S.items.get(S.crEdit),o={id:S.crEdit||newId("cr"),kind:"crule",match:r.match,type:r.type,cat:r.cat,at:prev&&prev.at||Date.now()};if(r.sub)o.sub=r.sub;
  const ch=!$("#crApplyL").hidden&&$("#crApply").checked?CR.changes(o,txs()).map(t=>{const n=Object.assign({},t,{cat:o.cat});if(o.sub)n.sub=o.sub;else delete n.sub;return n}):[];
  Store.putMany([o].concat(ch));$("#crDlg").close();
  toast((prev?"Regra guardada":"Regra criada")+(ch.length?` · ${ch.length} ${ch.length===1?"movimento mudou":"movimentos mudaram"} de categoria`:""))});
$("#crDel").onclick=()=>{const b=$("#crDel");if(!b.dataset.sure){b.dataset.sure=1;b.textContent="Apagar? Toca outra vez";return}
  Store.del(S.crEdit);$("#crDlg").close();toast("Regra apagada. Os movimentos ficam como estão.")};

/* --- Definições: subcategorias --- */
function renderSC(){if(!$("#scList"))return;const D=scDocs(),T=txs(),cur=$("#scCat").value||"out|Casa";
  const opt=(t,c)=>`<option value="${t}|${esc(c)}"${t+"|"+c===cur?" selected":""}>${esc(c)}</option>`;
  $("#scCat").innerHTML=`<optgroup label="Despesas">${crCats("out").map(c=>opt("out",c)).join("")}</optgroup><optgroup label="Receitas">${crCats("in").map(c=>opt("in",c)).join("")}</optgroup>`;
  if(!$("#scCat").value)$("#scCat").selectedIndex=0;
  const [st,sp]=$("#scCat").value.split("|"),sg=CR.suggestions(st,sp,crSubs(st,sp));
  $("#scSug").innerHTML=sg.length?`<span>Sugestões para ${esc(sp)}:</span>`+sg.slice(0,8).map(x=>`<button type="button" data-scs="${esc(x)}">+ ${esc(x)}</button>`).join(""):"";
  const groups=[];for(const t of["out","in"])for(const c of crCats(t)){const L=D.filter(s=>s.type===t&&s.parent===c).sort((a,b)=>a.name.localeCompare(b.name,"pt"));if(L.length)groups.push([t,c,L])}
  $("#scList").innerHTML=groups.length?groups.map(([t,c,L])=>`<div class="sc-g">${catTile(t,c)}<div><b>${esc(c)}${t==="in"?' <small class="muted">receita</small>':""}</b><div class="sc-chips">${L.map(s=>{const n=T.filter(x=>x.type===t&&x.cat===c&&x.sub===s.name).length;
      return `<button type="button" data-sc="${esc(s.id)}" title="Mudar o nome ou apagar">${esc(s.name)}${n?` <small>${n}</small>`:""}</button>`}).join("")}</div></div></div>`).join("")
    :`<div class="cr-empty"><b>Ainda não tens subcategorias.</b><span>Escolhe uma categoria em cima e escreve o nome, ou toca numa sugestão. Também podes criar ao registar um movimento.</span></div>`}
$("#scCat").addEventListener("change",renderSC);
$("#scAddF").addEventListener("submit",e=>{e.preventDefault();const [t,c]=$("#scCat").value.split("|"),n=$("#scName").value;
  if(crSubs(t,c).some(s=>CR.norm(s)===CR.norm(n))){toast(`${c} já tem essa subcategoria.`);return}
  const v=subAdd(t,c,n);if(v){$("#scName").value="";toast(`Subcategoria criada: ${c} › ${v}`)}});
$("#scSug").addEventListener("click",e=>{const b=e.target.closest("[data-scs]");if(!b)return;const [t,c]=$("#scCat").value.split("|");const v=subAdd(t,c,b.dataset.scs);if(v)toast(`Subcategoria criada: ${c} › ${v}`)});
$("#scList").addEventListener("click",e=>{const b=e.target.closest("[data-sc]");if(!b)return;const s=S.items.get(b.dataset.sc);if(!s)return;S.scEdit=s.id;
  const n=txs().filter(x=>x.type===s.type&&x.cat===s.parent&&x.sub===s.name).length,r=crRules().filter(x=>x.cat===s.parent&&x.sub===s.name).length;
  $("#scTitle").textContent=s.parent+" › "+s.name;$("#scRen").value=s.name;
  $("#scInfo").textContent=(n?`Usada em ${n} ${n===1?"movimento":"movimentos"}`:"Ainda não usada em movimentos")+(r?` e em ${r} ${r===1?"regra":"regras"}`:"")+". Mudar o nome muda em todos.";
  const d=$("#scDel");d.textContent="Apagar";delete d.dataset.sure;d.dataset.n=n;$("#scDlg").showModal()});
function scRewrite(s,name){const L=[];for(const t of txs())if(t.type===s.type&&t.cat===s.parent&&t.sub===s.name){const n=Object.assign({},t);if(name)n.sub=name;else delete n.sub;L.push(n)}
  for(const r of crRules())if(r.cat===s.parent&&r.sub===s.name){const n=Object.assign({},r);if(name)n.sub=name;else delete n.sub;L.push(n)}return L}
$("#scForm").addEventListener("submit",e=>{e.preventDefault();const s=S.items.get(S.scEdit);if(!s)return;const name=$("#scRen").value.trim().replace(/\s+/g," ").slice(0,24);
  if(!name){toast("Escreve um nome.");return}if(name===s.name){$("#scDlg").close();return}
  if(crSubs(s.type,s.parent).some(x=>x!==s.name&&CR.norm(x)===CR.norm(name))){toast(`${s.parent} já tem «${name}».`);return}
  Store.putMany([Object.assign({},s,{name})].concat(scRewrite(s,name)));$("#scDlg").close();toast("Nome mudado")});
$("#scDel").onclick=()=>{const s=S.items.get(S.scEdit),d=$("#scDel");if(!s)return;
  if(!d.dataset.sure){d.dataset.sure=1;d.textContent=+d.dataset.n?`Apagar? Os ${d.dataset.n} movimentos ficam só em ${s.parent}`:"Apagar? Toca outra vez";return}
  const L=scRewrite(s,"");Store.delMany([s.id]);if(L.length)Store.putMany(L);$("#scDlg").close();toast("Subcategoria apagada")};

/* --- relatórios e orçamentos: divisão por subcategoria (soma sempre na categoria-mãe) --- */
function crSubRows(list,cat,tot){if(!CR)return"";const P=CR.split(list,cat);if(!P.some(([k])=>k))return"";
  return `<div class="catsub">${P.map(([k,v])=>`<button type="button" data-csf="${esc(k?cat+" › "+k:cat)}"${k?"":' class="none"'} title="Ver estes movimentos"><span>${k?esc(k):"Sem subcategoria"}</span><span class="num">${eur(v)}<small>${tot?Math.round(v/tot*100):0}%</small></span></button>`).join("")}</div>`}
function crBudSub(list,cat){if(!CR)return"";const P=CR.split(list.filter(isOut),cat).filter(([k])=>k);if(!P.length)return"";
  return `<span class="budsub">${P.slice(0,4).map(([k,v])=>esc(k)+" "+eur0(v)).join(" · ")}${P.length>4?" · …":""}</span>`}
document.addEventListener("click",e=>{const b=e.target.closest("[data-csf]");if(b)movFilter({cat:b.dataset.csf,type:"out"})});
function crCatOpts(type,opt,cur){return crCats(type).map(c=>opt(c)+crSubs(type,c).map(s=>{const v=c+" › "+s;return `<option value="${esc(v)}"${v===cur?" selected":""}>  ↳ ${esc(s)}</option>`}).join("")).join("")}
