/* Importar extrato do banco: motor puro (sem DOM). Testes: node --test dev/bank/bank_engine.test.js */
const BK=(()=>{
const norm=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const pad=n=>String(n).padStart(2,"0");
const r2=v=>Math.round(v*100)/100;

/* ---- números: "1.234,56" "-12,50 €" "(12,50)" "12.50" "1,234.56" "12,50 D" ---- */
function parseAmt(v){
  if(typeof v==="number")return isFinite(v)?v:NaN;
  let s=String(v??"").trim();if(!s)return NaN;
  let neg=false;
  if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1)}
  const dc=/\s*(D|DB|DR|C|CR)\.?$/i.exec(s);if(dc&&/\d/.test(s.slice(0,dc.index))){if(/^D/i.test(dc[1]))neg=!neg;s=s.slice(0,dc.index)}
  s=s.replace(/[€$£]|EUR|USD|GBP/gi,"").replace(/[\s  ']/g,"");
  if(/^[+-]/.test(s)){if(s[0]==="-")neg=!neg;s=s.slice(1)}
  if(/-$/.test(s)){neg=!neg;s=s.slice(0,-1)}
  if(!/^[\d.,]+$/.test(s)||!/\d/.test(s))return NaN;
  const li=Math.max(s.lastIndexOf(","),s.lastIndexOf("."));
  let n;
  if(li>=0&&/^\d{1,2}$/.test(s.slice(li+1))&&!(s[li]==="."&&s.split(".").length>2))n=Number(s.slice(0,li).replace(/[.,]/g,"")+"."+s.slice(li+1));
  else n=Number(s.replace(/[.,]/g,""));
  return isFinite(n)?(neg?-n:n):NaN}

/* ---- datas ---- */
const MON={jan:1,fev:2,feb:2,mar:3,abr:4,apr:4,mai:5,may:5,jun:6,jul:7,ago:8,aug:8,set:9,sep:9,out:10,oct:10,nov:11,dez:12,dec:12};
function okDate(y,m,d){if(y<100)y+=2000;if(!(y>1990&&y<2100&&m>=1&&m<=12&&d>=1))return null;
  if(d>new Date(Date.UTC(y,m,0)).getUTCDate())return null;return y+"-"+pad(m)+"-"+pad(d)}
/* fmt: "dmy" | "mdy" | "ymd"; year: ano a usar quando falta (dd/mm) */
function parseDate(v,fmt,year){
  if(v instanceof Date&&!isNaN(v))return okDate(v.getFullYear(),v.getMonth()+1,v.getDate());
  if(typeof v==="number"){if(v>20000&&v<80000){const d=new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5);return okDate(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate())}return null}
  const s=String(v??"").trim();if(!s)return null;
  let m=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|[ T])/.exec(s);if(m)return okDate(+m[1],+m[2],+m[3]);
  m=/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:$|[ T,])/.exec(s);
  if(m){const a=+m[1],b=+m[2],y=+m[3];return fmt==="mdy"?okDate(y,a,b):okDate(y,b,a)}
  m=/^(\d{1,2})[ -/.]?([a-z]{3})[a-z]*\.?[ -/.]?(\d{2,4})?\b/i.exec(norm(s).replace(/ /g," "));
  if(m&&MON[m[2].toLowerCase()])return okDate(m[3]?+m[3]:year||new Date().getFullYear(),MON[m[2].toLowerCase()],+m[1]);
  m=/^(\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if(m&&year){const a=+m[1],b=+m[2];return fmt==="mdy"?okDate(year,a,b):okDate(year,b,a)}
  return null}
/* adivinha d/m/a vs m/d/a a partir dos valores */
function guessFmt(vals){let dmy=0,mdy=0;
  for(const v of vals){if(typeof v!=="string")continue;const m=/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/.exec(v.trim());if(!m)continue;if(+m[1]>12)dmy++;if(+m[2]>12)mdy++}
  return mdy>dmy?"mdy":"dmy"}

/* ---- texto → tabela ---- */
function csvParse(text,d){const rows=[];let row=[],cell="",q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
    else if(c==='"'&&cell.trim()==="")q=true,cell="";
    else if(c===d){row.push(cell);cell=""}
    else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(cell);rows.push(row);row=[];cell=""}
    else cell+=c}
  if(cell!==""||row.length){row.push(cell);rows.push(row)}
  return rows.map(r=>r.map(x=>x.trim())).filter(r=>r.some(x=>x!==""))}
function sniffDelim(text){const L=text.split(/\r?\n/).filter(l=>l.trim()).slice(0,40);let best=null,bs=0;
  for(const d of ["\t",";",",","|"]){const c=L.map(l=>l.split(d).length-1),n=c.filter(x=>x>0).length;if(!n)continue;
    const mode=c.sort((a,b)=>c.filter(x=>x===a).length-c.filter(x=>x===b).length).pop(),hits=L.map(l=>l.split(d).length-1).filter(x=>x===mode).length;
    const sc=hits*Math.min(mode,8)*(d===","?.6:1);if(mode>=2&&hits>=Math.max(2,L.length*.5)&&sc>bs){bs=sc;best=d}}
  return best}
/* texto colado/CSV: tabela se houver separador consistente, senão colunas por 2+ espaços */
function textRows(text){text=String(text||"").replace(/^﻿/,"");const d=sniffDelim(text);
  if(d)return{rows:csvParse(text,d),delim:d};
  const L=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean),sp=L.map(l=>l.split(/\s{2,}/).map(x=>x.trim()));
  const n=sp.filter(r=>r.length>=3).length;if(n>=Math.max(2,L.length*.5))return{rows:sp,delim:"  "};
  return{rows:null,delim:null}}

/* ---- deteção de colunas ---- */
const KW={
  date:[["data mov","data do mov","data movimento","data lancamento","data operacao","data da operacao","data transacao","data de inicio","started date","transaction date","booking date","fecha","date","data"],["data valor","data de conclusao","completed date","value date"]],
  desc:[["descricao","descritivo","description","designacao","detalhes","movimento","concepto","details","texto","narrativa","referencia","payee","beneficiario","merchant"],[]],
  amt:[["montante","valor","amount","importancia","quantia","importe","valor eur","montante eur"],[]],
  deb:[["debito","debitos","debit","saida","saidas","levantamento","pagamentos","money out","paid out"],[]],
  cred:[["credito","creditos","credit","entrada","entradas","deposito","recebimentos","money in","paid in"],[]],
  bal:[["saldo","balance","saldo contabilistico","saldo disponivel","saldo apos movimento","running balance"],[]],
  fee:[["comissao","comissoes","fee","fees","taxa"],[]],
  state:[["estado","state","status"],[]],
  type:[["tipo","type"],[]]};
function kwScore(h,k){const n=norm(h);if(!n)return 0;const [a,b]=KW[k];
  for(const w of a){if(n===w)return 3;}for(const w of a){if(n.startsWith(w+" ")||n.endsWith(" "+w)||n.includes(" "+w+" "))return 2}
  for(const w of b){if(n===w||n.startsWith(w))return 1}return 0}
function findHeader(rows){let best=-1,bs=0;
  for(let i=0;i<Math.min(rows.length,40);i++){const r=rows[i];let s=0;const ks=new Set();
    for(const c of r)for(const k in KW){const v=kwScore(c,k);if(v&&!ks.has(k)){ks.add(k);s+=v;break}}
    if((ks.has("date")&&(ks.has("amt")||ks.has("deb")||ks.has("cred")))&&s>bs){bs=s;best=i}}
  return best}
function colStats(rows,ci,fmt){let d=0,a=0,t=0,n=0,tl=0;
  for(const r of rows){const v=r[ci];if(v==null||v==="")continue;n++;
    if(parseDate(v,fmt,2000))d++;else if(!isNaN(parseAmt(v)))a++;else{t++;tl+=String(v).length}}
  return{n,d,a,t,avg:t?tl/t:0}}
function detect(rows){
  const hi=findHeader(rows),head=hi>=0?rows[hi]:null,body=rows.slice(hi+1).filter(r=>r.length>1),W=Math.max(0,...rows.slice(hi+1,hi+60).map(r=>r.length));
  const sample=body.slice(0,80);
  const fmt=guessFmt(sample.flatMap(r=>r.slice(0,W)));
  const map={date:-1,desc:-1,amt:-1,deb:-1,cred:-1,bal:-1,fee:-1,state:-1,fmt,inv:false};
  if(head){const used=new Set();
    for(const k of ["date","deb","cred","bal","fee","state","amt","desc"]){let bi=-1,bs=0;
      head.forEach((h,i)=>{if(used.has(i))return;const s=kwScore(h,k);if(s>bs){bs=s;bi=i}});
      if(bi>=0&&bs>=(k==="date"?1:2)){
        if(k==="amt"&&map.deb>=0&&map.cred>=0)continue;
        map[k]=bi;used.add(bi)}}
    if(map.amt>=0&&(map.deb>=0||map.cred>=0)){map.deb=map.cred=-1}
  }
  /* sem cabeçalho ou incompleto: pelos valores */
  const st=[];for(let i=0;i<W;i++)st[i]=colStats(sample,i,fmt);
  if(map.date<0){let b=-1;st.forEach((s,i)=>{if(s.n&&s.d/s.n>.7&&(b<0||s.d>st[b].d))b=i});map.date=b}
  if(map.desc<0){let b=-1;st.forEach((s,i)=>{if(i!==map.date&&s.t/(s.n||1)>.6&&(b<0||s.avg>st[b].avg))b=i});map.desc=b}
  if(map.amt<0&&map.deb<0&&map.cred<0){const nums=st.map((s,i)=>({i,s})).filter(x=>x.i!==map.date&&x.s.n&&x.s.a/x.s.n>.6).map(x=>x.i);
    if(nums.length===1)map.amt=nums[0];
    else if(nums.length>=2){/* última coluna numérica cheia = saldo, a anterior = montante */
      const full=nums.filter(i=>st[i].a/sample.length>.85);
      if(full.length>=2){map.bal=full[full.length-1];map.amt=full[full.length-2]}else if(full.length===1)map.amt=full[0];
      else{map.deb=nums[0];map.cred=nums[1]}}}
  return{head:hi,map,width:W,cols:head?head.map((h,i)=>h||"Coluna "+(i+1)):Array.from({length:W},(_,i)=>"Coluna "+(i+1))}}

const SKIP_STATE=/revert|declin|recus|pend|cancel|falh|fail|rejeit|anulad/;
/* linhas → movimentos {date, desc, amt (com sinal), bal|null, row} */
function extract(rows,head,map){const out=[];let skipped=0,bad=0;
  const year=new Date().getFullYear();
  rows.slice(head+1).forEach((r,ri)=>{
    const date=parseDate(r[map.date],map.fmt,year);
    if(!date){if(r.some(x=>String(x).trim()))bad++;return}
    if(map.state>=0&&SKIP_STATE.test(norm(r[map.state]))){skipped++;return}
    let amt=NaN;
    if(map.amt>=0)amt=parseAmt(r[map.amt]);
    else{const d=map.deb>=0?parseAmt(r[map.deb]):NaN,c=map.cred>=0?parseAmt(r[map.cred]):NaN;
      if(!isNaN(d)&&d!==0)amt=-Math.abs(d);else if(!isNaN(c)&&c!==0)amt=Math.abs(c);else if(!isNaN(d)||!isNaN(c))amt=0}
    if(isNaN(amt)){bad++;return}
    if(map.fee>=0){const f=parseAmt(r[map.fee]);if(f)amt-=Math.abs(f)}
    if(map.inv)amt=-amt;
    amt=r2(amt);if(!amt){skipped++;return}
    let desc=map.desc>=0?String(r[map.desc]??"").trim():"";
    if(!desc)desc=r.filter((x,i)=>i!==map.date&&i!==map.amt&&i!==map.bal&&typeof x==="string"&&isNaN(parseAmt(x))&&!parseDate(x,map.fmt,year)).join(" ").trim();
    const b=map.bal>=0?parseAmt(r[map.bal]):NaN;
    out.push({date,desc:desc.replace(/\s+/g," "),amt,bal:isNaN(b)?null:r2(b),row:head+1+ri})});
  /* uma só coluna de valor sem sinais: o sinal vem do saldo ou das palavras */
  if(map.amt>=0&&!map.inv&&out.length>=2&&out.every(e=>e.amt>0))signs(out);
  return{list:out,skipped,bad}}

/* texto sem colunas (copiado de um PDF ou do site do banco): data no início, valores no fim */
const AMT_RE=/[-+]?\(?\d{1,3}(?:[.\s ]\d{3})*,\d{2}\)?(?:\s?(?:€|EUR|D|C))?(?![\d])|[-+]?\d+\.\d{2}(?![\d.,])/g;
const DATE_RE=/^\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[-/.]\d{1,2}(?:[-/.]\d{2,4})?|\d{1,2}\s?[A-Za-z]{3}\.?(?:\s?\d{2,4})?)\b/;
const IN_WORDS=/\b(vencimento|salario|ordenado|remuneracao|reembolso|devolucao|estorno|juros credores|deposito|trf de|transferencia de|transf de|recebid|credito de|refund|salary|abono|subsidio|carregamento|top up|topup|money added|reembolsad)\b/;
const SEC_SKIP=/\b(pendente|pendentes|pending|revertid|reverted|cancelad|recusad|declined)\b/,SEC_ON=/\b(operacoes|movimentos|transacoes|transactions|lancamentos|extrato)\b/;
function lines(text,year){year=year||new Date().getFullYear();const out=[];let skip=false;
  const L=String(text||"").split(/\r?\n/);
  for(const raw of L){const l=raw.replace(/ /g," ").trim();const dm=DATE_RE.exec(l);
    if(!dm||!parseDate(dm[1],"dmy",year)){const n=norm(l);if(SEC_SKIP.test(n))skip=true;else if(SEC_ON.test(n))skip=false;continue}
    if(skip)continue;
    const date=parseDate(dm[1],"dmy",year);
    let rest=l.slice(dm[0].length).trim();
    const d2=DATE_RE.exec(rest);if(d2&&parseDate(d2[1],"dmy",year))rest=rest.slice(d2[0].length).trim(); /* data-valor */
    const am=[...rest.matchAll(AMT_RE)];if(!am.length)continue;
    const gap=(i,j)=>rest.slice(am[i].index+am[i][0].length,j<am.length?am[j].index:rest.length).replace(/€|EUR/gi,"").trim();
    let k=am.length-1;if(gap(k,am.length))continue;
    while(k>0&&!gap(k-1,k))k--;
    const tail=am.slice(k);
    const first=tail.length>=2?tail[tail.length-2]:tail[tail.length-1];
    const desc=rest.slice(0,tail[0].index).trim().replace(/\s+/g," ");if(!desc)continue;
    const v=parseAmt(first[0]),b=tail.length>=2?parseAmt(tail[tail.length-1]):NaN;
    if(isNaN(v)||!v)continue;
    const signed=/^[-+(]|[DC]$|\)$/.test(first[0].trim());
    out.push({date,desc,amt:r2(v),bal:isNaN(b)?null:r2(b),signed,row:out.length})}
  return signs(out)}
/* sinal: pelo saldo de linha para linha; senão por palavras */
function signs(out){
  const B=out.filter(e=>e.bal!=null).length>=Math.max(2,out.length*.8);
  /* ordem: crescente (saldo_i = saldo_(i-1) ± valor_i) ou decrescente (saldo_i = saldo_(i+1) ± valor_i) */
  let asc=0,desc=0;
  if(B)for(let i=1;i<out.length;i++){const p=out[i-1],e=out[i];if(p.bal==null||e.bal==null)continue;const d=Math.abs(e.bal-p.bal);
    if(Math.abs(d-Math.abs(e.amt))<.011)asc++;if(Math.abs(d-Math.abs(p.amt))<.011)desc++}
  for(let i=0;i<out.length;i++){const e=out[i];if(e.signed){delete e.signed;continue}
    let s=0;
    if(B&&e.bal!=null){const o=asc>=desc?out[i-1]:out[i+1];
      if(o&&o.bal!=null&&Math.abs(Math.abs(e.bal-o.bal)-Math.abs(e.amt))<.011)s=Math.sign(e.bal-o.bal)}
    if(!s)s=IN_WORDS.test(norm(e.desc))?1:-1;
    e.amt=r2(Math.abs(e.amt)*s);delete e.signed}
  return out}

/* saldo final do extrato: confere a ordem pelo saldo corrido */
function endBalance(list){const L=list.filter(e=>e.bal!=null).sort((a,b)=>(a.row??0)-(b.row??0));if(L.length<1)return null;
  const asc=L.slice(1).filter((e,i)=>Math.abs(L[i].bal+e.amt-e.bal)<.011).length,desc=L.slice(1).filter((e,i)=>Math.abs(e.bal+L[i].amt-L[i].bal)<.011).length;
  let last;if(asc>desc)last=L[L.length-1];else if(desc>asc)last=L[0];
  else{const s=L.slice().sort((a,b)=>a.date.localeCompare(b.date));if(s[0].date===s[s.length-1].date&&L.length>1)return null;last=L[0].date>=L[L.length-1].date?L[0]:L[L.length-1]}
  const maxD=list.reduce((m,e)=>e.date>m?e.date:m,"");
  return{date:maxD,bal:last.bal,ok:asc!==desc||L.length===1}}

/* ---- descrições ---- */
const NOISE=/\b(compra|compras|pagamento|pag|pagto|pgt|mb|multibanco|cartao|card|cart|debito|deb|direto|dd|trf|transf|transferencia|tef|sepa|inst|imediata|visa|mastercard|maestro|contactless|ctl|apple pay|google pay|n|no|nr|ref|referencia|data|de|do|da|em|para|p|pt|prt|lisboa|porto|eur|apl|pos|mbway|mb way|op|operacao|entidade|ent)\b/g;
function merchantKey(s){const n=norm(s).replace(/\d+/g," ").replace(NOISE," ").replace(/\b[a-z]\b/g," ").replace(/\s+/g," ").trim();return n.split(" ").slice(0,2).join(" ")}
function pretty(s){let t=String(s||"").replace(/\s+/g," ").trim(),pre="";
  const m=/^(compra|compras|pagamento|pag|pgt|trf|transf|transferencia|dd|deb\.? direto|debito direto|mb ?way|tpa|pos|atm|levantamento)(?![a-z])[-.\s]*(?:\d{2}-transac+o(?:e|õ)s\s+\w+\s*-\s*)?(\d[\d.]*\s*)?/i.exec(t);
  if(m&&m[0].length<t.length){const w=m[1].toLowerCase();pre=/mb ?way/.test(w)?"MB WAY ":/^(trf|transf)/.test(w)?"Transf. ":/^(dd|deb|debito)/.test(w)?"Déb. direto ":/^(atm|levant)/.test(w)?"Levantamento ":"";t=t.slice(m[0].length)}
  t=t.replace(/(^|[^*\d])\d{4,}\b/g,"$1").replace(/\s-\d{1,3}\b/g,"").replace(/\s{2,}/g," ").trim();
  if(t===t.toUpperCase()&&/[A-Z]{3}/.test(t))t=t.toLowerCase().replace(/(^|[\s(/.-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()).replace(/\b(Sa|Lda|Mb|Edp|Meo|Nos|Cp|Ctt|Bp|Uci|Xtb)\b/g,w=>w.toUpperCase()).replace(/\b(De|Da|Do|Dos|Das|E|Em|P)\b/g,w=>w.toLowerCase()).replace(/,\s*(sa|lda)\b/gi,(m,a)=>", "+a.toUpperCase());
  if(pre==="Transf. ")t=t.replace(/^(p\/|para)\s*/i,"para ").replace(/^de\s+/i,"de ");
  t=pre+t;
  return(t.trim()||String(s||"").trim()).slice(0,80)}
function sim(a,b){const A=new Set(norm(a).replace(NOISE," ").split(" ").filter(w=>w.length>2&&!/^\d+$/.test(w))),B=new Set(norm(b).replace(NOISE," ").split(" ").filter(w=>w.length>2&&!/^\d+$/.test(w)));
  if(!A.size||!B.size)return 0;let n=0;for(const w of A)if(B.has(w)||[...B].some(x=>x.length>3&&w.length>3&&(x.startsWith(w)||w.startsWith(x))))n++;return n/Math.min(A.size,B.size)}

/* ---- categorias ---- */
const RULES=[
 ["out",/\b(continente|pingo doce|lidl|aldi|intermarche|minipreco|mercadona|auchan|jumbo|spar|supermerc|meu super|coviran|froiz|el corte ingles super|apolonia)\b/,["Supermercado"]],
 ["out",/\b(via verde|viaverde|portagem|portagens|rne|rede expressos|flixbus|sncf|blablacar)\b/,["Transportes"]],
 ["out",/\b(galp|repsol|bp|prio|cepsa|shell|combust|gasolin|petrol|alves bandeira)\b/,["Combustível","Transportes"]],
 ["out",/\b(uber|bolt|cp|comboios|metro|carris|stcp|via verde|viaverde|brisa|portagem|ascendi|parque|parking|emel|fertagus|taxi|free now|flixbus|rede expressos|navegante|andante)\b/,["Transportes"]],
 ["out",/\b(netflix|spotify|disney|hbo|prime video|amazon prime|youtube|icloud|google one|google storage|chatgpt|openai|claude ai|anthropic|playstation|xbox|nintendo|dazn|sport tv|deezer|audible|patreon|proton|nordvpn|dropbox|microsoft 365|adobe)\b/,["Subscrições"]],
 ["out",/\b(restaur|cafe|pastelaria|snack|mcdonald|burger|kfc|pizza|telepizza|glovo|uber eats|bolt food|sushi|tasca|churrasq|padaria|starbucks|vitaminas|taberna|cervejaria|tasquinha|wok|restauration|boulangerie|brasserie|creperie|bistro|jede|selecta|vending)\b/,["Restauração"]],
 ["out",/\b(edp|endesa|goldenergy|iberdrola|epal|smas|aguas|meo|nos|vodafone|nowo|digi|gas natural|electricidade|eletricidade|uzo|woo|ctt|luzigas|super bock energia|payshop|eupago)\b/,["Contas"]],
 ["out",/\b(farmacia|wells|clinica|hospital|cuf|lusiadas|luz saude|dentist|medic|optica|multiopticas|analises|laborat|germano de sousa|joaquim chaves)\b/,["Saúde"]],
 ["out",/\b(zara|primark|bershka|pull bear|stradivarius|lefties|mango|h m|massimo dutti|springfield|kiabi|shein)\b/,["Vestuário","Compras"]],
 ["out",/\b(worten|fnac|pcdiga|pc diga|mediamarkt|apple store|globaldata)\b/,["Tecnologia","Compras"]],
 ["out",/\b(ikea|leroy|aki|maxmat|bricomarche|conforama|jysk|condominio|renda casa)\b/,["Casa"]],
 ["out",/\b(ginasio|fitness|holmes place|solinca|fitness hut|go fit|padel)\b/,["Desporto","Lazer"]],
 ["out",/\b(booking|airbnb|hotel|ryanair|tap air|easyjet|vueling|hostel|expedia)\b/,["Viagens","Lazer"]],
 ["out",/\b(cinema|cinemas|uci|ticketline|blueticket|steam|fanatical|humble|epic games|gog|museu|teatro|concerto)\b/,["Lazer"]],
 ["out",/\b(seguro|seguros|fidelidade|ageas|allianz|tranquilidade|generali|zurich|liberty|ok teleseguros|logo seguros)\b/,["Seguros","Contas"]],
 ["out",/\b(autoridade tributaria|financas|imposto unico|iuc|imi|seguranca social)\b/,["Impostos","Contas"]],
 ["out",/\b(comissao|comissoes|manutencao de conta|imposto selo|despesas de manutencao|anuidade|i selo)\b/,["Comissões","Contas"]],
 ["out",/\b(veterin|kiwoko|zu|petshop|tiendanimal)\b/,["Animais","Outros"]],
 ["out",/\b(escola|universidade|propina|curso|livraria|bertrand|wook|udemy|coursera)\b/,["Educação"]],
 ["out",/\b(xtb|trading 212|degiro|igcp|aforro|certificados|robinhood)\b/,["Investimento"]],
 ["out",/\b(prestacao|emprestimo|credito habitacao|cofidis|cetelem)\b/,["Créditos"]],
 ["out",/\b(amazon|aliexpress|temu|decathlon|el corte ingles|sport zone|wells|normal|action|tiger|flying tiger)\b/,["Compras"]],
 ["in",/\b(vencimento|salario|ordenado|remuneracao|payroll|salary)\b/,["Salário"]],
 ["in",/\b(reembolso|devolucao|refund|estorno|cashback)\b/,["Reembolsos"]],
 ["in",/\b(juros)\b/,["Juros","Outros"]],
 ["in",/\b(dividend|dividendo)\b/,["Dividendos"]],
 ["in",/\b(subsidio|seguranca social|abono|iefp)\b/,["Subsídios","Outros"]],
 ["in",/\b(renda|arrendamento)\b/,["Rendas"]],
 ["in",/\b(honorarios|freelance|fatura recibo)\b/,["Freelance"]]];
/* hist: Map merchantKey|type → cat (aprendido dos movimentos já guardados) */
function guessCat(e,hist,cats){const type=e.amt>0?"in":"out",L=cats[type]||[];
  const k=merchantKey(e.desc);if(k&&hist&&hist.has(type+"|"+k)&&L.includes(hist.get(type+"|"+k)))return hist.get(type+"|"+k);
  const n=" "+norm(e.desc)+" ";
  for(const [t,re,cs] of RULES){if(t!==type||!re.test(n))continue;const c=cs.find(x=>L.includes(x));if(c)return c}
  return L.includes("Outros")?"Outros":L[L.length-1]}
function catHistory(items){const m=new Map();
  items.filter(t=>t.kind==="tx"&&!t.demo&&t.cat).sort((a,b)=>(a.date||"").localeCompare(b.date||"")).forEach(t=>{
    for(const s of [t.bdesc,t.desc]){const k=merchantKey(s);if(k)m.set(t.type+"|"+k,t.cat)}});
  return m}

/* ---- chaves e emparelhamento ---- */
function keys(list,acct){const seen={};
  for(const e of list){const b=(acct||"-")+"|"+e.date+"|"+Math.round(e.amt*100)+"|"+norm(e.desc).replace(/ /g,"").slice(0,40);seen[b]=(seen[b]||0)+1;e.key=b+"|"+seen[b]}
  return list}
const dd=(a,b)=>Math.round(Math.abs(Date.parse(a+"T12:00:00Z")-Date.parse(b+"T12:00:00Z"))/864e5);
/* items: documentos da app (tx, xfer). Devolve, por linha: st new|same|maybe|dup, link (id), cands [{id,score,...}] */
function match(list,items,acct,opt){opt=Object.assign({days:3,maxDays:10},opt||{});
  const own=new Map();
  for(const o of items){if(o.demo)continue;const ks=o.bks||(o.bk?[o.bk]:[]);for(const k of ks)own.set(k,o.id)}
  const pool=items.filter(o=>!o.demo&&((o.kind==="tx"&&!o.bk)||(o.kind==="xfer"&&!(o.bks||[]).some(k=>k.split("|")[0]===(acct||"-")))));
  const pairs=[];
  list.forEach((e,i)=>{e.st="new";e.link=null;e.cands=[];
    if(own.has(e.key)){e.st="dup";e.link=own.get(e.key);return}
    const type=e.amt>0?"in":"out",A=Math.abs(e.amt);
    for(const o of pool){let ty,am=+o.amount||0,acctOk,xf=false;
      if(o.kind==="xfer"){if(!acct)continue;if(o.to===acct)ty="in";else if(o.from===acct)ty="out";else continue;acctOk=true;xf=true}
      else{ty=o.type;acctOk=!o.acct||!acct||o.acct===acct}
      if(ty!==type)continue;
      const diff=Math.abs(am-A);if(diff>Math.max(.5,A*.02)+.001)continue;
      const D=dd(o.date||"1970-01-01",e.date);if(D>opt.maxDays)continue;
      const s=xf?.5:sim(e.desc,o.desc||o.cat||""),exact=diff<.006;
      let sc=D+(exact?0:3+diff)+(acctOk?0:4)-s*2.5+(o.acct?0:.3);
      if(!exact&&s<.3&&D>opt.days)continue;
      pairs.push({i,id:o.id,sc,D,exact,acctOk,sim:s,diff})}});
  pairs.sort((a,b)=>a.sc-b.sc);
  for(const p of pairs){const e=list[p.i];if(e.cands.length<3&&!e.cands.some(c=>c.id===p.id))e.cands.push(p)}
  const taken=new Set();
  for(const p of pairs){const e=list[p.i];if(e.link||taken.has(p.id)||e.st==="dup")continue;
    const strong=p.exact&&p.acctOk&&p.D<=opt.days&&p.sc<=opt.days+.5,ok=p.sc<=8;
    if(!ok)continue;
    e.link=p.id;e.st=strong?"same":"maybe";e.def=strong||(p.sim>=.3&&p.acctOk)||(p.exact&&p.acctOk&&p.D<=opt.days+2)?"link":"new";taken.add(p.id)}
  for(const e of list){if(e.st==="maybe"&&e.def==="new"){taken.delete(e.link)}}
  return list}

return{norm,parseAmt,parseDate,guessFmt,csvParse,sniffDelim,textRows,detect,extract,lines,endBalance,merchantKey,pretty,sim,guessCat,catHistory,keys,match,RULES,KW};
})();
if(typeof module!=="undefined")module.exports=BK;
