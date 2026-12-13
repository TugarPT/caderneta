# Regras automáticas e subcategorias

Código-fonte de **Definições → Regras automáticas / Subcategorias** e das partes no formulário de movimento, no Importar extrato, em Relatórios, Orçamentos e no filtro de Transações. O `index.html` da raiz já o inclui.

| Ficheiro | O que é |
|---|---|
| `regras_engine.js` | Motor puro `CR`: encontrar a regra de uma descrição, movimentos apanhados, sugestões, subcategorias |
| `regras_engine.test.js` | Testes (`node --test dev/regras/*.test.js`) |
| `regras_ui.js`, `regras.css`, `regras_html.html`, `regras_cards.html` | Interface |
| `regras_patch.py` | Aplica tudo a um `caderneta.html` com o extrato já aplicado (idempotente, marcador `id="crDlg"`) |

- Regra `{kind:"crule", match, type, cat, sub?}`: apanha a palavra no início de uma palavra da descrição (sem acentos nem maiúsculas); padrões até 3 letras só como palavra inteira; o padrão mais comprido ganha.
- Subcategoria `{kind:"subcat", type, parent, name}`; o movimento guarda `tx.sub` e **nunca** muda `tx.cat`, por isso orçamentos e relatórios somam na categoria-mãe.
- No extrato, a regra ganha ao histórico e às palavras conhecidas do `BK.guessCat`.
