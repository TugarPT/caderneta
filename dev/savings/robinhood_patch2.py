#!/usr/bin/env python3
"""Poupanças · Robinhood (2.ª parte): modelo APY, fundo monetário, fim da promoção, simulador Robinhood e prazo em meses.

Uso: python3 robinhood_patch2.py ficheiro [ficheiro...]   (depois de robinhood_patch.py; idempotente)
- Taxa APY: a taxa indicada é efetiva anual; o juro diário usa a taxa nominal equivalente n·((1+APY)^(1/n)−1), n = vencimentos por ano,
  por isso um saldo parado rende exatamente ~5% num ano com crédito mensal.
- Doc sav type rh ganha promoEnd (data) e rateAfter (%): a taxa muda nessa data.
- Simulador: modo "rh" (APY, crédito mensal) e prazo em anos ou meses (sc.months).
"""
import sys

PAIRS = [
    # ---- motor
    ('rh:{name:"Robinhood",periodM:1,basis:365,cap:true,early:"keep",liquid:true,rate:5,irs:0}',
     'rh:{name:"Robinhood",periodM:1,basis:365,cap:true,early:"keep",liquid:true,rate:5,irs:0,apy:true,mmf:true}'),
    ('const P0=+p.amount||0,hist=[{d:start,r:num(p.rate)}].concat(',
     'const P0=+p.amount||0,hist=[{d:start,r:num(p.rate)}].concat(p.promoEnd&&num(p.rateAfter)!==null?[{d:p.promoEnd,r:+p.rateAfter}]:[],'),
    ('const seg=to=>{if(to<=t)return;const rr=rateAt(t).r;',
     '/* APY (taxa efetiva anual): juro diário à taxa nominal equivalente, para o ano render exatamente a APY com o crédito periódico */\n'
     '  const nPer=pm>0?12/pm:1,isApy=p.apy!==undefined?!!p.apy:!!T.apy,toNom=x=>x===null||!isApy?x:nPer*(Math.pow(1+x/100,1/nPer)-1)*100;\n'
     '  const seg=to=>{if(to<=t)return;const rr=toNom(rateAt(t).r);'),
    ('function simulate(sc){const Y=Math.max(1,Math.min(40,Math.round(+sc.years||1))),start=sc.start,end=addMonths(start,Y*12,"clamp"),',
     'function simulate(sc){const N=+sc.months>0?Math.max(1,Math.min(480,Math.round(+sc.months))):Math.max(1,Math.min(40,Math.round(+sc.years||1)))*12,start=sc.start,end=addMonths(start,N,"clamp"),'),
    ('const P0=Math.max(0,+sc.P0||0),M=Math.max(0,+sc.monthly||0),N=Y*12;',
     'const P0=Math.max(0,+sc.P0||0),M=Math.max(0,+sc.monthly||0);'),
    ('const r=Math.max(0,+sc.rate||0),cm=Math.max(1,Math.round(+sc.compM||1));',
     '/* modo rh (Robinhood): taxa APY, crédito mensal → juro mensal (1+APY)^(1/12)−1 */\n'
     '  const apy=sc.mode==="rh",r=Math.max(0,+sc.rate||0),cm=apy?1:Math.max(1,Math.round(+sc.compM||1)),mr=apy?Math.pow(1+r/100,1/12)-1:r/100/12;'),
    ('acc+=bal*r/100/12;', 'acc+=bal*mr;'),
    # ---- nomes e avisos
    ('rh:{n:"Robinhood · juro mensal",c:"#00a83e"}', 'rh:{n:"Robinhood · fundo monetário",c:"#00a83e"}'),
    ('<small>${T.n}${p.inst?" · "+esc(p.inst):""}</small></div></div>',
     '<small>${T.n}${p.inst?" · "+esc(p.inst):""}</small></div></div>${p.type==="rh"?svRhNote(p):""}'),
    ('function svOpenDet(id){',
     '/* aviso do produto Robinhood: fundo monetário, taxa promocional */\n'
     'function svRhNote(p){return `<p class="sv-risk" style="margin:8px 0 0;font-size:.78rem;line-height:1.35;color:var(--ink-2);border-left:3px solid var(--warn);padding-left:8px">Fundo monetário: não é um depósito bancário garantido. Taxa promocional, pode mudar${p.promoEnd?" · promoção até "+dmy(p.promoEnd)+(p.rateAfter!=null?", depois "+svPct(p.rateAfter):""):""}.</p>`}\n'
     'function svOpenDet(id){'),
    (':`${SV_T[o.type||"outro"].n} · desde ${dmy(o.date)}${o.inst?" · "+esc(o.inst):""}`;',
     ':`${SV_T[o.type||"outro"].n} · desde ${dmy(o.date)}${o.inst?" · "+esc(o.inst):""}`+(o.type==="rh"?svRhNote(o):"");'),
    # ---- formulário do produto
    ('<label for="svPSched" id="svPSchedL" hidden>',
     '<div class="row2" id="svPPromoW" hidden>\n      <label for="svPPromo">Promoção até (opcional)<input id="svPPromo" type="date"></label>\n      <label for="svPAfter">Taxa depois (%, opcional)<input id="svPAfter" inputmode="decimal" placeholder="Ex.: 2"></label>\n    </div>\n    <label for="svPSched" id="svPSchedL" hidden>'),
    ('const ct=t==="ct";$("#svPSchedL").hidden=!ct;$("#svPRate").closest("label").hidden=ct;',
     'const ct=t==="ct";$("#svPSchedL").hidden=!ct;$("#svPRate").closest("label").hidden=ct;$("#svPPromoW").hidden=t!=="rh";$("#svPRateL").firstChild.textContent=t==="rh"?"Rendimento anual (APY, %)":"TANB (%, bruta)";'),
    ('t==="rh"?"Robinhood: juro anual (5% por omissão) calculado todos os dias sobre o saldo e pago no saldo todos os meses. Podes depositar e levantar quando quiseres. A Robinhood não retém IRS português: os juros entram brutos e declaras-os no IRS (por isso a taxa de IRS vem a 0%; muda-a se quiseres ver o valor já líquido)."',
     't==="rh"?"Robinhood: o dinheiro não investido vai para um fundo monetário. O rendimento é uma taxa anual APY (5% na promoção), calculado todos os dias e creditado no saldo todos os meses. Podes depositar e levantar quando quiseres. A taxa pode mudar e a promoção pode terminar: se souberes quando, indica a data e a taxa seguinte (senão a app continua com a taxa atual). Não é um depósito bancário garantido: tem riscos de investimento. A Robinhood não retém IRS português: os juros entram brutos e declaras-os no IRS (por isso o IRS vem a 0%)."'),
    ('$("#svPAmt").disabled=!!(p&&(p.moves||[]).length);S.svPre=null;',
     '$("#svPAmt").disabled=!!(p&&(p.moves||[]).length);$("#svPPromo").value=x.promoEnd||"";$("#svPAfter").value=x.rateAfter!=null?numStr(x.rateAfter):"";S.svPre=null;'),
    ('if(term!=null&&!(term>=1&&term<=600))return err(',
     'const pe=$("#svPPromo").value,pa=$("#svPAfter").value.trim()?parseNum($("#svPAfter").value):null;\n'
     '  if(t==="rh"&&pe&&pe<=d)return err("O fim da promoção tem de ser depois da data de início.","#svPPromo");if(t==="rh"&&pa!==null&&!(pa>=0&&pa<30))return err("A taxa depois da promoção fica entre 0 e 30%.","#svPAfter");\n'
     '  if(term!=null&&!(term>=1&&term<=600))return err('),
    ('irs:irs==null?undefined:irs,acct:',
     'irs:irs==null?undefined:irs,promoEnd:t==="rh"&&pe?pe:undefined,rateAfter:t==="rh"&&pa!==null?pa:undefined,acct:'),
    # ---- simulador
    ('<option value="rate">Taxa fixa (conta poupança, depósito…)</option>',
     '<option value="rate">Taxa fixa (conta poupança, depósito…)</option><option value="rh">Robinhood (rendimento APY, juros todos os meses)</option>'),
    ('<label for="svSimY">Duração (anos)<input id="svSimY" type="number" min="1" max="40" step="1" value="10"></label>',
     '<label for="svSimY">Prazo<span style="display:flex;gap:8px"><input id="svSimY" type="number" min="1" max="480" step="1" value="10" style="flex:1;min-width:0"><select id="svSimYU" aria-label="Unidade do prazo" style="width:auto"><option value="y">anos</option><option value="m">meses</option></select></span></label>'),
    ('years:+g("#svSimY"),start:', 'years:g("#svSimYU")==="m"?+g("#svSimY")/12:+g("#svSimY"),months:g("#svSimYU")==="m"?+g("#svSimY"):undefined,start:'),
    ('if(!(s.years>=1&&s.years<=40))return"A duração vai de 1 a 40 anos.";\n  if(s.mode==="cafF"&&s.years>15)',
     'const nM=s.months>0?s.months:s.years*12;if(!(nM>=1&&nM<=480&&Math.round(nM)===nM))return"O prazo vai de 1 mês a 40 anos (480 meses).";\n  if(s.mode==="cafF"&&nM>180)'),
    ('const svSimLbl=s=>`${s.mode==="cafF"?"Aforro F":"Taxa fixa"}',
     'const svSimDur=s=>s.months>0?`${s.months} ${s.months===1?"mês":"meses"}`:`${s.years} ${s.years===1?"ano":"anos"}`;\n'
     'const svSimLbl=s=>`${s.mode==="cafF"?"Aforro F":s.mode==="rh"?"Robinhood APY":"Taxa fixa"}'),
    ('· ${s.years} ${s.years===1?"ano":"anos"}`;', '· ${svSimDur(s)}`;'),
    ('function svSim(){const s=svSimRead(),cf=s.mode==="cafF";$("#svSimRL").firstChild.textContent=cf?"Taxa base hipotética (%)":"Taxa anual hipotética (TANB, %)";$("#svSimCL").hidden=cf;',
     'function svSim(){const s=svSimRead(),cf=s.mode==="cafF",rh=s.mode==="rh";$("#svSimRL").firstChild.textContent=cf?"Taxa base hipotética (%)":rh?"Rendimento anual (APY, %)":"Taxa anual hipotética (TANB, %)";$("#svSimCL").hidden=cf||rh;'),
    ('$("#svSimHelp").textContent=cf?',
     '$("#svSimHelp").textContent=rh?"Robinhood: a taxa é anual efetiva (APY). O rendimento conta todos os dias e é creditado no saldo todos os meses, por isso cada mês rende (1 + APY)^(1/12) − 1 (≈ 0,407% a 5%). É uma simulação com taxa constante: a taxa pode mudar e a promoção pode terminar. Não é um depósito bancário garantido.":cf?'),
    ('["Juros líquidos",`+ ${eur(r.net)}`,"good"],["Valor final",eur(r.final),"fin"]]',
     '["Juros líquidos",`+ ${eur(r.net)}`,"good"]].concat(rh?[["Média por mês",`+ ${eur(r.net/Math.max(1,r.series.length-1))}`,"good"]]:[],[["Valor final",eur(r.final),"fin"]])'),
    ('$("#svSimStart").value=todayISO();\n',
     '$("#svSimStart").value=todayISO();\n'
     '/* ao escolher Robinhood no simulador: 5% APY e IRS 0 (sem retenção portuguesa); ao sair, volta ao IRS das definições */\n'
     '$("#svSimMode").addEventListener("change",()=>{const m=$("#svSimMode").value;if(m==="rh"){$("#svSimR").value="5";$("#svSimIrs").value="0"}else if($("#svSimIrs").value==="0")$("#svSimIrs").value=String(svCfg().tax.rate).replace(".",",");svSim()});\n'
     '$("#svSimYU").addEventListener("input",()=>{const v=$("#svSimY"),m=$("#svSimYU").value==="m";v.value=String(m?Math.max(1,Math.round(+v.value||1))*12:Math.max(1,Math.round((+v.value||12)/12)));svSim()});\n'
     '$("#svSimReset").addEventListener("click",()=>{$("#svSimYU").value="y"},true);\n'),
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
