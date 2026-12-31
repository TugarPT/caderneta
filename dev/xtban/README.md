# Análise da XTB

Sub-aba **Análise XTB** em Investimentos (aparece quando há posições da XTB). Motor puro `XA` em `xtban_engine.js` (testes: `node --test dev/xtban/*.test.js`), interface em `xtban_ui.js`, `xtban.css`, `xtban_tab.html`; `xtban_patch.py` aplica (marcador `id="isub-xan"`).

- Resultado de cada posição (real + potencial, € ou %), concentração (maior posição, 3 maiores, número efetivo = 1/Σpeso²), vendas (taxa de acerto, melhor/pior), dinheiro recebido por mês/ano (dividendos `divs[]` + vendas `sales[]` com data), IRS das mais-valias por ano a 28% (ganhos e perdas do ano compensam), frases-resumo.
- A importação passa a guardar `{id:"xtbacct", kind:"xtbacct", dep, wd, interest, orphanDiv, updated}` (do período do extrato).
