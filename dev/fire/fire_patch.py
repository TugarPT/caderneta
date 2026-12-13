#!/usr/bin/env python3
"""Independência financeira (FIRE): nova aba com a idade em que podes parar de trabalhar.

Uso: python3 fire_patch.py in.html out.html   (idempotente: marcador id="tab-fire")
Lê, ao lado deste ficheiro: fire_engine.js (motor puro, testes em fire_engine.test.js), fire_ui.js, fire.css, fire_tab.html.
Dados: um documento {id:"fire", kind:"fire", birth, exp?, save?, cap?, ret?, swr?}; os campos que faltam vêm do histórico
(média dos últimos 12 meses completos, despesas sem a categoria Investimento) e do património de hoje.
"""
import sys, pathlib

here = pathlib.Path(__file__).resolve().parent
src = open(sys.argv[1], encoding="utf8").read()
if 'id="tab-fire"' in src:
    sys.exit("already patched")
rd = lambda n: (here / n).read_text(encoding="utf8")

def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit("anchor count %d != %d: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

TAB = ('<button role="tab" data-tab="fire" aria-selected="false"><svg class="tic" viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round">'
       '<path d="M5 21V4"/><path d="M5 4.5c3-1.8 5.5 1.8 8.5 0s4.5-.6 5.5 0v8c-1-.6-2.5-1.8-5.5 0s-5.5-1.8-8.5 0"/></svg><span>Independência</span></button>\n    ')
rep('<button role="tab" data-tab="relatorios"', TAB + '<button role="tab" data-tab="relatorios"')
rep("\n</style>", "\n" + rd("fire.css") + "</style>")
rep('  <!-- DEFINIÇÕES -->', rd("fire_tab.html") + '  <!-- DEFINIÇÕES -->')
rep('  if(t==="relatorios"){renderSpend(txs());renderCompare()}', '  if(t==="relatorios"){renderSpend(txs());renderCompare()}\n  if(t==="fire")renderFire();')
rep('renderRecs();renderSubs();', 'renderRecs();renderSubs();if(S.tab==="fire")renderFire();')
rep('/* ---------- constants & helpers ---------- */\n', '/* ---------- constants & helpers ---------- */\n' + rd("fire_engine.js").replace('if(typeof module!=="undefined")module.exports=FI;\n', ''))
rep('\nStore.init();', '\n' + rd("fire_ui.js") + '\nStore.init();')
faq = ('<details><summary>Como funciona a Independência financeira?</summary><p>Diz com que idade o que juntaste chega para viveres dos rendimentos. O teu número é o que gastas num ano a dividir pela taxa que tiras por ano (4% = 25 vezes o que gastas). A app parte do teu património de hoje e junta, todos os meses, o que poupas mais os juros. Gastos e poupança vêm da média dos teus últimos 12 meses (o dinheiro que vai para investimentos conta como poupança). Podes escrever outros valores para experimentar e voltar ao histórico quando quiseres. É uma estimativa a preços de hoje, não uma garantia.</p></details>\n      ')
rep('<details><summary>Onde ficam os meus dados?</summary>', faq + '<details><summary>Onde ficam os meus dados?</summary>')
open(sys.argv[2], "w", encoding="utf8").write(src)
print("ok", len(src))
