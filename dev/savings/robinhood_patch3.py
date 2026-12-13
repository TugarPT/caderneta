#!/usr/bin/env python3
"""Poupanças · Robinhood (3.ª parte): simulador com fim da promoção, tabela mês a mês e rendimento por dia.

Uso: python3 robinhood_patch3.py ficheiro [ficheiro...]   (depois de robinhood_patch2.py; idempotente)
- simulate(): sc.promoM (meses com a taxa promocional) + sc.rateAfter (% depois); devolve rows[] mês a mês
  {d,open,dep,gross,tax,close,rate} e day0 (rendimento bruto do 1.º dia) nos modos de saldo único (rate/rh).
"""
import sys

PAIRS = [
    # ---- motor
    ('const apy=sc.mode==="rh",r=Math.max(0,+sc.rate||0),cm=apy?1:Math.max(1,Math.round(+sc.compM||1)),mr=apy?Math.pow(1+r/100,1/12)-1:r/100/12;let bal=0,acc=0;series=[];\n'
     '  for(let m=0;m<=N;m++){if(m>0){acc+=bal*mr;if(m%cm===0||m===N){const g=r2(acc),t=r2(g*irs/100);gross+=g;tax+=t;bal=r2(bal+g-t);acc=0}}\n'
     '    if(m<N){const c=m===0?P0:M;bal=r2(bal+c)}',
     '/* promoção: os primeiros promoM meses à taxa indicada, depois rateAfter */\n'
     '  const apy=sc.mode==="rh",r=Math.max(0,+sc.rate||0),cm=apy?1:Math.max(1,Math.round(+sc.compM||1)),pM=apy&&+sc.promoM>0&&num(sc.rateAfter)!==null?Math.round(+sc.promoM):0,rA=Math.max(0,+sc.rateAfter||0);\n'
     '  const rateM=m=>pM&&m>pM?rA:r,mrOf=x=>apy?Math.pow(1+x/100,1/12)-1:x/100/12;let bal=0,acc=0,open=0,lastDep=0,mG=0,mT=0;series=[];const rows=[];\n'
     '  for(let m=0;m<=N;m++){if(m>0){open=bal;acc+=bal*mrOf(rateM(m));mG=0;mT=0;if(m%cm===0||m===N){const g=r2(acc),t=r2(g*irs/100);gross+=g;tax+=t;bal=r2(bal+g-t);acc=0;mG=g;mT=t}\n'
     '      rows.push({m,d:months[m],dep:lastDep,open:r2(open-lastDep),gross:mG,tax:mT,close:bal,rate:rateM(m)})}\n'
     '    if(m<N){const c=m===0?P0:M;bal=r2(bal+c);lastDep=c}'),
    ('series[N].inv=invested;gross=r2(gross);tax=r2(tax);\n  return{invested,gross,tax,net:r2(gross-tax),final:bal,series,subs:1,end,reforcos:contrib.length-1}}',
     'series[N].inv=invested;gross=r2(gross);tax=r2(tax);const day0=r2(P0*(apy?Math.pow(1+r/100,1/365)-1:r/100/365));\n'
     '  return{invested,gross,tax,net:r2(gross-tax),final:bal,series,subs:1,end,reforcos:contrib.length-1,rows,day0,promoM:pM&&pM<N?pM:0,promoEnd:pM&&pM<N?months[pM]:null}}'),
    # ---- formulário do simulador
    ('<label for="svSimC" id="svSimCL" hidden>',
     '<div class="row2" id="svSimPromoW" hidden>\n            <label for="svSimPM">Promoção dura (meses, opcional)<input id="svSimPM" type="number" min="1" max="480" step="1" placeholder="sem fim"></label>\n            <label for="svSimRA">Taxa depois (APY, %)<input id="svSimRA" inputmode="decimal" placeholder="Ex.: 2"></label>\n          </div>\n          <label for="svSimC" id="svSimCL" hidden>'),
    ('<div class="sv-chart" id="svSimChart"></div>\n        </div>',
     '<div class="sv-chart" id="svSimChart"></div>\n          <details class="sv-simrows" id="svSimRowsW" hidden><summary>Ver mês a mês</summary><div class="sv-tablewrap"><table class="sv-table" id="svSimRows"></table></div><button class="link more" type="button" id="svSimMore" hidden>Ver todos os meses</button></details>\n        </div>'),
    ('months:g("#svSimYU")==="m"?+g("#svSimY"):undefined,start:',
     'months:g("#svSimYU")==="m"?+g("#svSimY"):undefined,promoM:mode==="rh"&&g("#svSimPM").trim()?+g("#svSimPM"):undefined,rateAfter:mode==="rh"&&g("#svSimRA").trim()?parseNum(g("#svSimRA")):undefined,start:'),
    ('const nM=s.months>0?s.months:s.years*12;',
     'if(s.promoM!==undefined&&!(s.promoM>=1&&s.promoM<=480&&Math.round(s.promoM)===s.promoM))return"A promoção dura de 1 a 480 meses.";if(s.promoM!==undefined&&s.rateAfter===undefined)return"Indica a taxa depois da promoção.";if(s.rateAfter!==undefined&&!(s.rateAfter>=0&&s.rateAfter<=20))return"A taxa depois da promoção fica entre 0 e 20%.";\n  const nM=s.months>0?s.months:s.years*12;'),
    ('· ${svSimDur(s)}`;', '${s.promoM?" → "+svPct(s.rateAfter,2)+" após "+s.promoM+" m":""} · ${svSimDur(s)}`;'),
    ('$("#svSimCL").hidden=cf||rh;', '$("#svSimCL").hidden=cf||rh;$("#svSimPromoW").hidden=!rh;'),
    ('.concat(rh?[["Média por mês",`+ ${eur(r.net/Math.max(1,r.series.length-1))}`,"good"]]:[],',
     '.concat(rh?[["Média por mês",`+ ${eur(r.net/Math.max(1,r.series.length-1))}`,"good"],["Ao dia, no início",`+ ${eur(r.day0)}`,"good"]]:[],'),
    ('svChart("#svSimChart",{pts:r.series.map(p=>({d:p.d,v:p.value,inv:p.inv})),label:"Crescimento simulado",',
     'svSimRows(r,cf);svChart("#svSimChart",{pts:r.series.map(p=>({d:p.d,v:p.value,inv:p.inv})),split:r.promoEnd||undefined,splitLbl:"fim da promoção",label:"Crescimento simulado",'),
    ('style="font-size:10px">hoje</text>`}', 'style="font-size:10px">${o.splitLbl||"hoje"}</text>`}'),
    ('const svSimDur=s=>',
     '/* tabela mês a mês do simulador (modos de saldo único); a linha do fim da promoção fica marcada */\n'
     'function svSimRows(r,cf){const W=$("#svSimRowsW");W.hidden=cf||!r.rows||!r.rows.length;if(W.hidden){$("#svSimRows").innerHTML="";return}\n'
     '  $("#svSimRows").innerHTML=`<thead><tr><th scope="col">Mês</th><th scope="col" class="r">Saldo inicial</th><th scope="col" class="r">Depósito</th><th scope="col" class="r">Taxa</th><th scope="col" class="r">Juros</th><th scope="col" class="r">IRS</th><th scope="col" class="r">Saldo final</th></tr></thead><tbody>${r.rows.slice(0,SV.simAll?1e4:12).map(x=>`<tr${r.promoM&&x.m===r.promoM+1?\' class="sv-promo"\':""}><td data-l="Mês"><b>${x.m}</b> <small>${MSHORT[+x.d.slice(5,7)-1]} ${x.d.slice(2,4)}</small></td><td data-l="Saldo inicial" class="r num">${eur(x.open)}</td><td data-l="Depósito" class="r num">${x.dep?"+ "+eur(x.dep):"—"}</td><td data-l="Taxa" class="r num">${svPct(x.rate,2)}</td><td data-l="Juros" class="r num" style="color:var(--in)">${x.gross?"+ "+eur(x.gross):"—"}</td><td data-l="IRS" class="r num">${x.tax?"− "+eur(x.tax):"—"}</td><td data-l="Saldo final" class="r num"><b>${eur(x.close)}</b></td></tr>`).join("")}</tbody>`;$("#svSimMore").hidden=SV.simAll||r.rows.length<=12;$("#svSimMore").textContent="Ver os "+r.rows.length+" meses"}\n'
     'const svSimDur=s=>'),
    ('$("#svSimMode").addEventListener("change",()=>{',
     '$("#svSimMore").addEventListener("click",()=>{SV.simAll=true;svSim()});\n'
     '["#svSimPM","#svSimRA"].forEach(id=>$(id).addEventListener("input",()=>{clearTimeout(SV.simT);SV.simT=setTimeout(svSim,180)}));\n'
     '$("#svSimMode").addEventListener("change",()=>{'),
    ('"Robinhood: a taxa é anual efetiva (APY). O rendimento conta todos os dias e é creditado no saldo todos os meses, por isso cada mês rende (1 + APY)^(1/12) − 1 (≈ 0,407% a 5%). É uma simulação com taxa constante: a taxa pode mudar e a promoção pode terminar. Não é um depósito bancário garantido."',
     '"Robinhood: a taxa é anual efetiva (APY). O rendimento conta todos os dias e é creditado no saldo todos os meses, por isso cada mês rende (1 + APY)^(1/12) − 1 (≈ 0,407% a 5%). A taxa pode mudar e a promoção pode terminar: indica quantos meses dura e a taxa seguinte para ver o efeito (sem isso, a simulação mantém a taxa). Não é um depósito bancário garantido."'),
]

files = {f: open(f, encoding="utf8").read() for f in sys.argv[1:]}
for old, new in PAIRS:
    hits = [f for f, s in files.items() if old in s and new not in s]
    done = [f for f, s in files.items() if new in s]
    if not hits:
        if done: continue
        sys.exit("anchor not found: " + old[:90])
    for f in hits:
        if files[f].count(old) != 1: sys.exit("anchor count != 1 in %s: %s" % (f, old[:90]))
        files[f] = files[f].replace(old, new)
for f, s in files.items():
    open(f, "w", encoding="utf8").write(s)
print("ok")
