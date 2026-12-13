#!/usr/bin/env python3
"""Investimentos · Robinhood: cada produto Robinhood (doc sav type "rh") aparece como posição na sub-aba "Robinhood"
e no Resumo ("Onde está o dinheiro"), sem contar duas vezes no património.

Uso: python3 robinhood_inv_patch.py ficheiro [ficheiro...]   (depois de robinhood_patch*.py; idempotente: marcador id="isub-rh")
- Posição sintética rhInv(): id "rh:<id>", rh:<id>, qty 1, cost = valor atual (juros já creditados contam como reinvestidos),
  price = valor + juros a correr no mês (lucro potencial), income = juros líquidos já creditados (lucro real).
- Património: as posições entram em portValue(); svSavValue() deixa de somar os produtos rh quando o valor da carteira
  já os inclui (hoje, snapshots marcados rh:1, ou sem snapshot).
"""
import sys

PAIRS = [
    # sub-aba
    ('#tab-investimentos[data-isub="outras"] [data-isp]:not([data-isp~="outras"]),',
     '#tab-investimentos[data-isub="outras"] [data-isp]:not([data-isp~="outras"]),\n#tab-investimentos[data-isub="rh"] [data-isp]:not([data-isp~="rh"]),'),
    ('<span class="n"></span></button>\n      <button type="button" role="tab" id="isub-outras"',
     '<span class="n"></span></button>\n      <button type="button" role="tab" id="isub-rh" data-isub="rh" aria-selected="false" tabindex="-1">Robinhood<span class="n"></span></button>\n      <button type="button" role="tab" id="isub-outras"'),
    ('<button class="btn primary" type="button" id="invNew" data-isp="resumo outras">+ Nova posição</button></div>',
     '<button class="btn primary" type="button" id="invNew" data-isp="resumo outras">+ Nova posição</button><button class="btn primary" type="button" data-isp="rh" data-svnew="sav" data-svtype="rh">+ Robinhood</button></div>'),
    ('id="invPos" data-isp="xtb caf outras"', 'id="invPos" data-isp="xtb caf rh outras"'),
    # posições sintéticas
    ('const invs=()=>[...S.items.values()].filter(o=>o.kind==="inv").concat(cafs().map(cafInv));',
     'const invs=()=>[...S.items.values()].filter(o=>o.kind==="inv").concat(cafs().map(cafInv),rhInvs());'),
    ('const svSavValue=d=>svAll().sav.reduce((s,x)=>s+SE.valueAt(x.r.points,d),0);',
     '/* produtos Robinhood como posições de Investimentos (sub-aba Robinhood); ver robinhood_inv_patch.py */\n'
     'function rhInvs(){try{return svAll().sav.filter(x=>x.doc.type==="rh").map(({doc:p,r})=>{const t=todayISO(),v=SE.wealthAt(r,t),open=!r.closed&&v>0,acc=r.accrued||0,irs=r.events.length?r.events[0].irs:0,rt=svCurRate(r);\n'
     '  return{id:"rh:"+p.id,kind:"inv",rh:p.id,name:p.name||"Robinhood",ticker:"",cls:"Fundo monetário",qty:open?1:0,cost:open?svR2(v):0,price:open?svR2(v+acc*(1-irs/100)):0,buyDate:p.date,\n'
     '    expRet:rt&&rt.gross!=null?rt.gross:+p.rate||0,income:svR2(r.netToDate||0),realized:0,soldCost:0,sales:[],demo:!!p.demo,updated:t,rhK:{rate:rt?rt.gross:p.rate,next:r.next,acc,pr:svR2(r.points.length?SE.principalAt(r.points,t):0)}}})}catch(e){console.error(e);return[]}}\n'
     '/* sem rhOnly: valor dos produtos que a carteira de Investimentos ainda não inclui */\n'
     'const svSavValue=(d,noRh)=>svAll().sav.filter(x=>!(noRh&&x.doc.type==="rh")).reduce((s,x)=>s+SE.valueAt(x.r.points,d),0);'),
    ('    r.port+=svSavValue(e<t?e:t)}catch(err){console.error(err)}return r})(nwAt);',
     '    let sn=null;if(e<t)for(const x of C.snaps||[]){if(x.date<=e)sn=x;else break}\n'
     '    if(e<t&&!sn)r.port-=(C.live||[]).filter(i=>i.rh&&i.buyDate&&i.buyDate<=e).reduce((a,i)=>a+(+i.qty||0)*(+i.cost||0),0);\n'
     '    r.port+=svSavValue(e<t?e:t,e>=t||!!(sn&&sn.rh))}catch(err){console.error(err)}return r})(nwAt);'),
    ('Store.put({id,kind:"snap",date:d,val:Math.round(val*100)/100,inv:Math.round(inv*100)/100})},1500)}',
     'Store.put({id,kind:"snap",date:d,val:Math.round(val*100)/100,inv:Math.round(inv*100)/100,rh:1})},1500)}'),
    ('const old=S.items.get(id);if(old&&Math.abs(old.val-val)<.005&&Math.abs(old.inv-inv)<.005)return;',
     'const old=S.items.get(id);if(old&&old.rh&&Math.abs(old.val-val)<.005&&Math.abs(old.inv-inv)<.005)return;'),
    # origem, nomes, contagens
    ('const invSrc=i=>i.caf?"caf":i.source==="xtb"?"xtb":"outras";', 'const invSrc=i=>i.caf?"caf":i.rh?"rh":i.source==="xtb"?"xtb":"outras";'),
    ('outras:{n:"Outras posições",c:"#8a62d6",',
     'rh:{n:"Robinhood",c:"#00a83e",ic:\'<path d="M5 18c3-1 5-4 6-8l1-4 2 4c1 2 3 3 5 3"/><circle cx="12" cy="5" r="1.5"/>\'},outras:{n:"Outras posições",c:"#8a62d6",'),
    ('outras:"Sem outras posições."};',
     'outras:"Sem outras posições.",rh:"Ainda não tens a Robinhood registada. Carrega em “+ Robinhood”: escreves o montante e a data, e os juros (5% APY, creditados todos os meses) calculam-se sozinhos."};'),
    ('cnt={xtb:0,caf:0,outras:0},has={xtb:0,caf:0,outras:0};', 'cnt={xtb:0,caf:0,rh:0,outras:0},has={xtb:0,caf:0,rh:0,outras:0};'),
    ('ks=["xtb","caf","outras"].filter(k=>has[k])', 'ks=["xtb","caf","rh","outras"].filter(k=>has[k])'),
    ('{xtb:"Valor na XTB",caf:"Valor dos Certificados de Aforro",outras:"Valor das outras posições"}[k];',
     '{xtb:"Valor na XTB",caf:"Valor dos Certificados de Aforro",rh:"Valor na Robinhood",outras:"Valor das outras posições"}[k];'),
    ('k==="xtb"?"Ainda sem posições da XTB.":k==="caf"?"Ainda sem certificados.":"";',
     'k==="xtb"?"Ainda sem posições da XTB.":k==="caf"?"Ainda sem certificados.":k==="rh"?"Ainda sem a Robinhood registada.":"";\n'
     '    if(k==="rh"&&n){const R=all.filter(x=>x.i.rh&&!x.s.closed),pr=R.reduce((a,x)=>a+(x.i.rhK.pr||0),0);$("#iSub").innerHTML=`${n===1?"1 conta":n+" contas"} · depositado ${eur0(pr)} · juros recebidos <b class="num" style="color:var(--in)">${seur0(s.real)}</b> · a correr este mês <b class="num" style="color:var(--in)">${seur0(s.unreal)}</b>`}'),
    ('else if(k==="caf")$("#iFresh").textContent=has.caf?"Calculado com a taxa base de "+pct2(cafBase())+".":"";',
     'else if(k==="caf")$("#iFresh").textContent=has.caf?"Calculado com a taxa base de "+pct2(cafBase())+".":"";\n'
     '    else if(k==="rh")$("#iFresh").textContent=has.rh?"Fundo monetário, não é um depósito garantido. Juros calculados todos os dias e creditados todos os meses; o detalhe está em Poupanças.":"";'),
    # cartão da posição
    ('<small>${i.caf?"subscrito "+eur0(s.cost):NUM.format(s.qty)+" × "+eur(s.price)}</small>',
     '<small>${i.rh?"APY "+pct2(+i.rhK.rate||0):i.caf?"subscrito "+eur0(s.cost):NUM.format(s.qty)+" × "+eur(s.price)}</small>'),
    ('${s.closed||i.caf?"":`<div><span class="k">Preço atual</span>',
     '${s.closed||!i.rh?"":`<div><span class="k">Depositado</span><span class="val">${eur(i.rhK.pr)}</span><small>sem os juros</small></div><div><span class="k">Próximos juros</span><span class="val">${i.rhK.next?"+ "+eur(i.rhK.next.net):"—"}</span><small>${i.rhK.next?"a "+dmy(i.rhK.next.date)+" (estimativa)":""}</small></div>`}\n'
     '      ${s.closed||i.caf||i.rh?"":`<div><span class="k">Preço atual</span>'),
    ('${spct(s.upct)} · ${i.caf?"juros já somados, recebes ao resgatar":"se vendesses hoje"}',
     '${spct(s.upct)} · ${i.rh?"juros a correr, creditados no fim do mês":i.caf?"juros já somados, recebes ao resgatar":"se vendesses hoje"}'),
    ('${i.caf?"":`<div><span class="k">Lucro esperado</span>', '${i.caf||i.rh?"":`<div><span class="k">Lucro esperado</span>'),
    ('${s.closed||i.caf?"":`<div><span class="k">Preço médio</span>', '${s.closed||i.caf||i.rh?"":`<div><span class="k">Preço médio</span>'),
    ('${i.caf?"":planBar(s)}', '${i.caf||i.rh?"":planBar(s)}${i.rh?svRhNote(S.items.get(i.rh)||{}):""}'),
    ('<div class="actions">${i.caf?`<button class="del edit" data-cafedit=',
     '<div class="actions">${i.rh?`<button class="del edit" data-svdet="${esc(i.rh)}">Detalhe</button>${s.closed?"":`<button class="del edit" data-svred="${esc(i.rh)}">Depositar / levantar</button>`}<button class="del edit" data-svedit="${esc(i.rh)}">Editar</button>`:i.caf?`<button class="del edit" data-cafedit='),
    # classe própria (cor no gráfico de alocação; também disponível para posições manuais)
    ('["PPR","#cf9f22"],["Cripto","#e0803a"],["Outro","#7c8597"]];', '["PPR","#cf9f22"],["Cripto","#e0803a"],["Fundo monetário","#14a37f"],["Outro","#7c8597"]];'),
    # exclusões: preços desatualizados, dividendos
    ('P=invs().filter(i=>!i.caf&&!i.demo&&', 'P=invs().filter(i=>!i.caf&&!i.rh&&!i.demo&&'),
    ('const divEligible=x=>!x.i.caf&&!x.s.closed;', 'const divEligible=x=>!x.i.caf&&!x.i.rh&&!x.s.closed;'),
]

partial = "--partial" in sys.argv  # fontes em dev/savings: só as âncoras que lá existem
files = {f: open(f, encoding="utf8").read() for f in sys.argv[1:] if f != "--partial"}
for old, new in PAIRS:
    hits = [f for f, s in files.items() if old in s and new not in s]
    done = [f for f, s in files.items() if new in s]
    if not hits:
        if done or partial: continue
        sys.exit("anchor not found: " + old[:90])
    for f in hits:
        if files[f].count(old) != 1: sys.exit("anchor count != 1 in %s: %s" % (f, old[:90]))
        files[f] = files[f].replace(old, new)
for f, s in files.items():
    open(f, "w", encoding="utf8").write(s)
print("ok")
