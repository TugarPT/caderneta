#!/usr/bin/env python3
"""Regras automáticas de categoria + subcategorias.

Uso: python3 regras_patch.py in.html out.html   (idempotente: marcador id="crDlg"; precisa do bank_patch já aplicado)
Lê, ao lado deste ficheiro: regras_engine.js (motor puro, testes em regras_engine.test.js), regras_ui.js, regras.css,
regras_html.html (janelas), regras_cards.html (cartões em Definições).

Dados: {kind:"crule", match, type:"out"|"in", cat, sub?, at}; {kind:"subcat", type, parent, name}; movimento ganha tx.sub.
A subcategoria nunca muda tx.cat, por isso orçamentos, relatórios e tudo o resto continuam a somar na categoria-mãe.
"""
import sys, pathlib

here = pathlib.Path(__file__).resolve().parent
src = open(sys.argv[1], encoding="utf8").read()
if 'id="crDlg"' in src:
    sys.exit("already patched")
if 'id="bxDlg"' not in src:
    sys.exit("aplica primeiro o bank_patch.py")
rd = lambda n: (here / n).read_text(encoding="utf8")

def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit("anchor count %d != %d: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

rep("\n</style>", "\n" + rd("regras.css") + "</style>")
rep('<dialog id="bkDlg"', rd("regras_html.html") + '<dialog id="bkDlg"')
rep('<div class="card" id="ntCard">', rd("regras_cards.html") + '<div class="card" id="ntCard">')
# formulário de movimento: subcategoria + aviso da regra + proposta de regra
rep('<label for="txDesc">Descrição<input id="txDesc" placeholder="Ex.: Supermercado" autocomplete="off"></label>',
    '<label for="txDesc">Descrição<input id="txDesc" placeholder="Ex.: Supermercado" autocomplete="off"></label>\n          <p class="cr-hint" id="crHint" hidden role="status"></p>')
rep('<select id="txCat" hidden aria-hidden="true" tabindex="-1"></select></div>',
    '<select id="txCat" hidden aria-hidden="true" tabindex="-1"></select></div>\n          <div class="subl" id="subL"><span class="flabel" id="subLbl">Subcategoria</span><div class="subpick" id="subPick" role="radiogroup" aria-labelledby="subLbl"></div></div>')
rep('</div>\n        </form>\n        <div class="card" id="recCard">',
    '</div>\n          <div class="cr-sug" id="crSug" hidden role="status"></div>\n        </form>\n        <div class="card" id="recCard">')
rep('function fillCats(type,sel){', 'function fillCats(type,sel){fillCats0(type,sel);subPickRender()}\nfunction fillCats0(type,sel){')
rep('function resetTxForm(){S.editTx=null;', 'function resetTxForm(){S.editTx=null;S.txSub="";S.subNew=false;S.catManual=false;S.crAuto=null;$("#crHint").hidden=true;')
rep('S.editTx=t.id;S.editFrom=t.id;', 'S.editTx=t.id;S.editFrom=t.id;S.txSub=t.sub||"";S.subNew=false;S.catManual=true;$("#crHint").hidden=true;$("#crSug").hidden=true;')
rep("  rcCommit(o,rcPrev);\n",
    "  {const sb=S.txSub;if(sb&&crSubs(o.type,o.cat).includes(sb))o.sub=sb}\n  crAfterSave(o);\n  rcCommit(o,rcPrev);\n")
# lista, pesquisa e filtro mostram/apanham a subcategoria
rep('${esc(t.cat)}${a?" · "+esc(a.name):""}', '${esc(t.cat)}${t.sub?" › "+esc(t.sub):""}${a?" · "+esc(a.name):""}')
rep('<span>${esc(t.cat)}</span></span>', '<span>${esc(t.cat)}${t.sub?" › "+esc(t.sub):""}</span></span>', 2)
rep('+" "+t.cat+" "+(a?a.name', '+" "+t.cat+" "+(t.sub||"")+" "+(a?a.name')
rep('if(f.cat)list=list.filter(t=>t.cat===f.cat);', 'if(f.cat)list=list.filter(t=>t.cat===f.cat||f.cat.includes(" › ")&&t.cat+" › "+(t.sub||"")===f.cat);')
rep('<optgroup label="Despesas">${OUT_CATS.map(c=>opt(c[0])).join("")}</optgroup><optgroup label="Receitas">${IN_CATS.map(c=>opt(c[0])).join("")}</optgroup>',
    '<optgroup label="Despesas">${crCatOpts("out",opt,f.cat)}</optgroup><optgroup label="Receitas">${crCatOpts("in",opt,f.cat)}</optgroup>')
# relatórios: divisão por subcategoria dentro de cada categoria; orçamentos: linha com as subcategorias
rep('"></i></span></div>`}).join("")\n    :`<p class="muted">Sem despesas ${W.label}',
    '"></i></span>${crSubRows(cur,c,v)}</div>`}).join("")\n    :`<p class="muted">Sem despesas ${W.label}')
rep('${r.l?` de ${eur0(r.l)}`:""}</span></div>', '${r.l?` de ${eur0(r.l)}`:""}</span>${crBudSub(cur.list,r.c)}</div>')
rep('renderRecs();renderSubs();', 'renderRecs();renderSubs();renderCR();')
# importar extrato: a regra ganha ao histórico e às palavras conhecidas
rep('e.cat=BK.guessCat(e,H,C);', 'e.cat=BK.guessCat(e,H,C);e.sub="";e.rule="";{const r=crFind(e.desc,e.type);if(r){e.cat=r.cat;e.sub=r.sub||"";e.rule=r.match}}')
rep('BX.list[+c].cat=t.value}', 'BX.list[+c].cat=t.value;BX.list[+c].sub="";BX.list[+c].rule=""}')
rep('cat:e.cat,date:e.date', 'cat:e.cat,sub:e.sub||undefined,date:e.date')
rep('.join("")}</select>`:""}</div>`;', '.join("")}</select>${e.rule?`<span class="bx-rule" title="Categoria escolhida pela regra «${esc(e.rule)}»${e.sub?" ("+esc(e.cat+" › "+e.sub)+")":""}">regra${e.sub?" · "+esc(e.sub):""}</span>`:""}`:""}</div>`;')
# código (antes de Store.init: render() usa estas funções logo no arranque)
rep('\nStore.init();', '\n' + rd("regras_ui.js") + '\nStore.init();')
# o motor vai para o início: render() pode correr antes de Store.init()
rep('/* ---------- constants & helpers ---------- */\n', '/* ---------- constants & helpers ---------- */\n' + rd("regras_engine.js").replace('if(typeof module!=="undefined")module.exports=CR;\n', ''))
faq = ('<details><summary>Como faço para a categoria se escolher sozinha?</summary><p>Em Definições → Regras automáticas carrega em “+ Nova regra”: escreves uma palavra da descrição (por exemplo «continente») e a categoria (Supermercado). A partir daí, ao escrever um movimento com essa palavra a categoria muda sozinha, e ao importar o extrato do banco a regra ganha à adivinha da app (aparece “regra” na linha). Ao criar a regra podes também mudar os movimentos antigos. Se escolheres uma categoria à mão, a app pergunta se queres guardar isso como regra.</p></details>\n      '
       '<details><summary>Para que servem as subcategorias?</summary><p>Para dividir uma categoria, por exemplo Casa → Luz, Água, Gás. Cria-as em Definições → Subcategorias (há sugestões) ou ao registar um movimento, por baixo das categorias. A subcategoria nunca sai da categoria-mãe: o orçamento de Casa continua a somar tudo. Em Relatórios vês quanto foi para cada uma e, ao tocar, os movimentos. No filtro de Transações também as podes escolher.</p></details>\n      ')
rep('<details><summary>Onde ficam os meus dados?</summary>', faq + '<details><summary>Onde ficam os meus dados?</summary>')
open(sys.argv[2], "w", encoding="utf8").write(src)
print("ok", len(src))
