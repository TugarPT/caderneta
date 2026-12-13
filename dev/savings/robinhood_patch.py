#!/usr/bin/env python3
"""Poupanças: produto "Robinhood" (juro de 5%/ano, pago e somado ao saldo todos os meses).

Uso: python3 robinhood_patch.py ficheiro [ficheiro...]
Aplica cada alteração ao ficheiro onde está a âncora (index.html/caderneta.html ou as fontes em dev/savings).
Idempotente: marcador 'data-svt="rh"' / 'rh:{name:"Robinhood"'.
Tipo novo em SE.RULES.sav: rh {periodM:1, basis:365, cap:true, liquid:true, rate:5, irs:0}.
"""
import sys

PAIRS = [
    # motor: regras do produto
    ('outro:{name:"Outro produto",periodM:12,basis:365,cap:true,early:"keep"}',
     'outro:{name:"Outro produto",periodM:12,basis:365,cap:true,early:"keep"},\n'
     '    /* Robinhood: juro sobre o saldo, calculado por dia e pago todos os meses no saldo; sem retenção de IRS português */\n'
     '    rh:{name:"Robinhood",periodM:1,basis:365,cap:true,early:"keep",liquid:true,rate:5,irs:0}'),
    # motor: taxa de IRS por omissão do tipo de produto
    ('const T=RULES.sav[p.type]||RULES.sav.outro,today=ctx.today,irs=num(p.irs)!==null?+p.irs:(num(ctx.irs)!==null?+ctx.irs:TAX.rate);',
     'const T=RULES.sav[p.type]||RULES.sav.outro,today=ctx.today,irs=num(p.irs)!==null?+p.irs:num(T.irs)!==null?+T.irs:(num(ctx.irs)!==null?+ctx.irs:TAX.rate);'),
    # cores/nome do tipo
    ('outro:{n:"Outro produto",c:"#64748b"}};', 'outro:{n:"Outro produto",c:"#64748b"},rh:{n:"Robinhood · juro mensal",c:"#00a83e"}};'),
    # diálogo: botão do tipo
    ('<button type="button" role="radio" data-svt="outro"',
     '<button type="button" role="radio" data-svt="rh" aria-checked="false">Robinhood</button>\n      <button type="button" role="radio" data-svt="outro"'),
    # ajuda do tipo
    (':t==="ct"?"Certificados do Tesouro:',
     ':t==="rh"?"Robinhood: juro anual (5% por omissão) calculado todos os dias sobre o saldo e pago no saldo todos os meses. Podes depositar e levantar quando quiseres. A Robinhood não retém IRS português: os juros entram brutos e declaras-os no IRS (por isso a taxa de IRS vem a 0%; muda-a se quiseres ver o valor já líquido).":t==="ct"?"Certificados do Tesouro:'),
    # valores por omissão ao escolher o tipo
    ('if(t==="dp"&&!$("#svPTerm").value)$("#svPTerm").value=T.termM}});',
     'if(t==="dp"&&!$("#svPTerm").value)$("#svPTerm").value=T.termM;svPreset(t)}});\n'
     '/* preenche os campos que o tipo de produto define (ex.: Robinhood 5%, IRS 0) e limpa-os ao mudar para outro tipo, se ainda não foram alterados */\n'
     'function svPreset(t){const T=SE.RULES.sav[t]||{},o=S.svPre||{},F=[["#svPRate","rate"],["#svPIrs","irs"],["#svPName","name"]];\n'
     '  F.forEach(([f,k])=>{const el=$(f),old=o[k]!=null?(k==="rate"||k==="irs"?numStr(o[k]):o[k]):null;if(old!=null&&el.value===old)el.value="";\n'
     '    if(t!=="outro"&&T.rate!=null&&T[k]!=null&&!el.value)el.value=k==="rate"||k==="irs"?numStr(T[k]):T[k]});\n'
     '  S.svPre=T.rate!=null?T:null}'),
    ('$("#svPAmt").disabled=!!(p&&(p.moves||[]).length);$("#svProdDlg").showModal()',
     '$("#svPAmt").disabled=!!(p&&(p.moves||[]).length);S.svPre=null;if(!p)svPreset(x.type);$("#svProdDlg").showModal()'),
    # atalhos "+ Robinhood"
    (':svOpenProd(null);return}},false);', ':svOpenProd(null,n.dataset.svtype);return}},false);'),
    ('<button class="btn" type="button" data-svnew="sav">+ Outro produto</button><button class="btn primary" type="button" data-svnew="caf">+ Certificados de Aforro</button></span>',
     '<button class="btn" type="button" data-svnew="sav" data-svtype="rh">+ Robinhood</button><button class="btn" type="button" data-svnew="sav">+ Outro produto</button><button class="btn primary" type="button" data-svnew="caf">+ Certificados de Aforro</button></span>'),
    ('<button class="btn primary" type="button" data-svnew="caf">+ Certificados de Aforro</button><button class="btn" type="button" data-svnew="sav">+ Outro produto</button></div></div>',
     '<button class="btn primary" type="button" data-svnew="caf">+ Certificados de Aforro</button><button class="btn" type="button" data-svnew="sav" data-svtype="rh">+ Robinhood</button><button class="btn" type="button" data-svnew="sav">+ Outro produto</button></div></div>'),
    ('<p>Certificados do Tesouro, contas poupança, depósitos a prazo e outros.</p>',
     '<p>Certificados do Tesouro, contas poupança, Robinhood, depósitos a prazo e outros.</p>'),
]

files = {f: open(f, encoding="utf8").read() for f in sys.argv[1:]}
for old, new in PAIRS:
    hits = [f for f, s in files.items() if old in s and new not in s]
    done = [f for f, s in files.items() if new in s]
    if not hits:
        if done: continue
        sys.exit("anchor not found: " + old[:80])
    for f in hits:
        if files[f].count(old) != 1: sys.exit("anchor count != 1 in %s: %s" % (f, old[:80]))
        files[f] = files[f].replace(old, new)
for f, s in files.items():
    open(f, "w", encoding="utf8").write(s)
print("ok")
