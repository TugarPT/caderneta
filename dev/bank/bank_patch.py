#!/usr/bin/env python3
"""Importar extrato do banco (Transações → Importar extrato; Contas → Importar extrato).

Uso: python3 bank_patch.py in.html out.html   (idempotente: marcador id="bxDlg")
Lê, ao lado deste ficheiro: bank_engine.js (motor puro, testes em bank_engine.test.js), bank_ui.js, bank.css, bank_dialog.html.

Dados: tx importado = {..., bk: chave da linha do banco, bdesc: descrição original, src:"bank"}; movimento já registado
que o banco confirma ganha bk/bdesc (e a conta, se não tinha). Transferência: bks:[chaves]. localStorage "caderneta.bxMap"
(colunas por formato de extrato), "caderneta.bxAcct" (última conta), "caderneta.bxLast" (para Desfazer).
"""
import sys, pathlib

here = pathlib.Path(__file__).resolve().parent
src = open(sys.argv[1], encoding="utf8").read()
rd = lambda n: (here / n).read_text(encoding="utf8")
JS = lambda: rd("bank_engine.js").replace('if(typeof module!=="undefined")module.exports=BK;\n', '') + '\n' + rd("bank_ui.js")
if 'id="bxDlg"' in src:
    # já aplicado: só troca o código (motor + interface) pela versão atual
    a = src.index("/* Importar extrato do banco: motor puro")
    END = 'if(b)openBx(b.dataset.bxnew||"")});'
    b = src.index(END, a) + len(END)
    new = JS().rstrip("\n")
    if src[a:b] == new:
        sys.exit("already up to date")
    src = src[:a] + new + src[b:]
    open(sys.argv[2], "w", encoding="utf8").write(src)
    print("updated", len(src))
    sys.exit(0)

def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit("anchor count %d != %d: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

IC = '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M3.5 9.5 12 4.5l8.5 5M5.5 10v6M9.5 10v6M14.5 10v6M18.5 10v6M3.5 19.5h9"/><path d="M19 14v7M16 18l3 3 3-3"/></svg>'

rep("\n</style>", "\n" + rd("bank.css") + "</style>")
rep('<dialog id="bkDlg"', rd("bank_dialog.html") + '<dialog id="bkDlg"')
# Transações: botão ao lado de Filtros
rep('<button class="btn fbtn" type="button" id="fToggle"',
    '<span style="display:inline-flex;gap:8px;flex-wrap:wrap"><button class="btn fbtn" type="button" id="bxBtn" data-bxnew>' + IC + 'Importar extrato</button><button class="btn fbtn" type="button" id="fToggle"')
rep('Filtros<span class="fcount" id="fCount" hidden></span></button>', 'Filtros<span class="fcount" id="fCount" hidden></span></button></span>')
# Contas: botão no topo
rep('<button class="btn" type="button" id="xferBtn" data-xnew>⇄ Transferir</button>',
    '<button class="btn" type="button" data-bxnew style="display:inline-flex;align-items:center;gap:6px">' + IC + 'Importar extrato</button><button class="btn" type="button" id="xferBtn" data-xnew>⇄ Transferir</button>')
# lista: marca "conferido com o banco"
rep("""${t.loan?' · <span title="Juros ou encargos de um crédito (aba Empréstimos)">crédito</span>':""}""",
    """${t.loan?' · <span title="Juros ou encargos de um crédito (aba Empréstimos)">crédito</span>':""}${t.bk?' · <span class="bkm" title="Conferido com o extrato do banco">✓ banco</span>':""}""")
# editar um movimento não apaga a ligação ao banco
rep("  if(prevTx&&prevTx.rec)o.rec=prevTx.rec;\n",
    "  if(prevTx&&prevTx.rec)o.rec=prevTx.rec;\n  if(prevTx){if(prevTx.bk)o.bk=prevTx.bk;if(prevTx.bdesc)o.bdesc=prevTx.bdesc;if(prevTx.src)o.src=prevTx.src}\n")
rep('/* ask the browser to keep this data even when space runs low */',
    JS() + '\n/* ask the browser to keep this data even when space runs low */')
faq = ('<details><summary>Como meto os movimentos do banco?</summary><p>Em Transações (ou Contas) carrega em “Importar extrato”, escolhe a conta e o ficheiro que o banco exporta (CSV, Excel ou PDF), ou cola o texto dos movimentos. A Caderneta compara cada linha com o que já registaste (mesmo valor, data até 3 dias de diferença e descrição parecida) e separa: <b>novos</b>, <b>já registados</b> e <b>a confirmar</b>. Em cada linha podes mudar a decisão e a categoria. Os que já tinhas ficam ligados ao banco (aparece “✓ banco”) e não se duplicam; podes importar o mesmo mês outra vez sem repetir nada. Se o extrato tiver saldo, mostra se bate certo e deixa acertar. Enganaste-te? Abre outra vez o Importar extrato e carrega em Desfazer.</p></details>\n      ')
rep('<details><summary>Onde ficam os meus dados?</summary>', faq + '<details><summary>Onde ficam os meus dados?</summary>')
open(sys.argv[2], "w", encoding="utf8").write(src)
print("ok", len(src))
