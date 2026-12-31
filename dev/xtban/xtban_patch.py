#!/usr/bin/env python3
"""Análise da XTB: nova sub-aba em Investimentos com o resultado de cada posição, concentração, vendas,
dinheiro recebido por mês/ano, estimativa de IRS das mais-valias e frases-resumo.

Uso: python3 xtban_patch.py in.html out.html   (idempotente: marcador id="isub-xan")
Lê, ao lado deste ficheiro: xtban_engine.js (motor puro, testes em xtban_engine.test.js), xtban_ui.js, xtban.css, xtban_tab.html.
Dados: só lê as posições source:"xtb". A importação passa a guardar também {id:"xtbacct", kind:"xtbacct", dep, wd, interest, orphanDiv, updated}
(depósitos, levantamentos e juros do saldo, do período do extrato).
"""
import sys, pathlib

here = pathlib.Path(__file__).resolve().parent
src = open(sys.argv[1], encoding="utf8").read()
if 'id="isub-xan"' in src:
    sys.exit("already patched")
rd = lambda n: (here / n).read_text(encoding="utf8")

def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit("anchor count %d != %d: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# sub-aba, logo a seguir à XTB (só aparece quando há posições da XTB)
rep('<button type="button" role="tab" id="isub-caf" data-isub="caf"',
    '<button type="button" role="tab" id="isub-xan" data-isub="xan" aria-selected="false" tabindex="-1" hidden><span>Análise<span class="lg"> XTB</span></span></button>\n      '
    '<button type="button" role="tab" id="isub-caf" data-isub="caf"')
# botões do topo: "Ver análise" na XTB; importar também na análise
rep('<button class="btn primary" type="button" id="xtbBtn" data-isp="xtb">',
    '<button class="btn" type="button" id="xaGo" data-isp="xtb">Ver análise</button><button class="btn primary" type="button" id="xtbBtn" data-isp="xtb xan">')
rep('    <div class="card caf" id="cafCard" data-isp="caf">', rd("xtban_tab.html") + '    <div class="card caf" id="cafCard" data-isp="caf">')
rep("\n</style>", "\n" + rd("xtban.css") + "</style>")
# a sub-aba "xan" não é uma origem (SRC), por isso é aceite à parte
rep('  if(!SRC[S.isub])S.isub="resumo";\n', '  if(S.isub==="xan"&&all.length&&!has.xtb)S.isub="resumo";\n  if(!SRC[S.isub]&&S.isub!=="xan")S.isub="resumo";\n')
rep('if(k==="outras")b.hidden=!has.outras;', 'if(k==="outras")b.hidden=!has.outras;if(k==="xan")b.hidden=!has.xtb;')
rep('  renderCafMini(all);renderDiv(all);\n', '  renderCafMini(all);renderDiv(all);renderXan(all);\n')
# importação: guarda depósitos, levantamentos e juros do saldo
rep('if(objs.length){S.isub="xtb";Store.putMany(objs)}',
    'if(objs.length){S.isub="xtb";const C=xtbData.cash||{};Store.putMany(objs.concat([{id:"xtbacct",kind:"xtbacct",dep:Math.round((+C.dep||0)*100)/100,wd:Math.round((+C.wd||0)*100)/100,interest:Math.round((+C.interest||0)*100)/100,orphanDiv:Math.round((+C.orphanDiv||0)*100)/100,updated:t}]))}')
rep('/* ---------- constants & helpers ---------- */\n', '/* ---------- constants & helpers ---------- */\n' + rd("xtban_engine.js").replace('if(typeof module!=="undefined")module.exports=XA;\n', ''))
rep('\nStore.init();', '\n' + rd("xtban_ui.js") + '\nStore.init();')
faq = ('<details><summary>O que mostra a Análise XTB?</summary><p>Fica em Investimentos, ao lado da XTB, e usa só o último extrato que importaste. Mostra quanto te deu cada posição (lucro real mais o potencial), onde está concentrado o dinheiro, quantas vendas deram lucro, os dividendos e as vendas mês a mês ou ano a ano, e uma estimativa do IRS das mais-valias de cada ano a 28%, com ganhos e perdas do mesmo ano a compensar. É uma ajuda para perceber a conta e preparar a declaração, não substitui os documentos da XTB.</p></details>\n      ')
rep('<details><summary>Onde ficam os meus dados?</summary>', faq + '<details><summary>Onde ficam os meus dados?</summary>')
open(sys.argv[2], "w", encoding="utf8").write(src)
print("ok", len(src))
