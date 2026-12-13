# Independência financeira (FIRE)

Aba **Independência**. Motor puro `FI` em `fire_engine.js` (testes: `node --test dev/fire/*.test.js`), interface em `fire_ui.js`, `fire.css`, `fire_tab.html`; `fire_patch.py` aplica (marcador `id="tab-fire"`).

- Número FIRE = despesa anual ÷ taxa de levantamento. Simulação mês a mês: juros (rendimento real composto) e depois a poupança do mês, até aos 100.
- Por defeito: gastos e poupança = média dos últimos 12 meses completos (meses vazios no meio contam; despesas sem a categoria Investimento), capital = património de hoje (como no Dashboard). Rendimento 5% real, levantamento 4%.
- Guardado em `{id:"fire", kind:"fire", birth, exp?, save?, cap?, ret?, swr?}`; campo vazio = histórico.
