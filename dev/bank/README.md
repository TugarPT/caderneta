# Importar extrato do banco

Código-fonte de **Transações → Importar extrato** (também em Contas). O `index.html` da raiz já o inclui.

| Ficheiro | O que é |
|---|---|
| `bank_engine.js` | Motor puro: lê CSV/texto/linhas de PDF, deteta colunas (PT/EN), datas e valores, emparelha com o que já está registado, adivinha categorias |
| `bank_engine.test.js` | Testes (`node --test dev/bank/*.test.js`) |
| `bank_ui.js`, `bank.css`, `bank_dialog.html` | Interface (3 passos: origem → colunas → confirmar) |
| `bank_patch.py` | Aplica tudo a um `caderneta.html` (idempotente, marcador `id="bxDlg"`) |

## Como funciona
- **Ficheiros**: CSV/TXT (UTF-8 ou Windows-1252), Excel (.xls/.xlsx/.ods, SheetJS do cdnjs), PDF com texto (pdf.js 3.11 do cdnjs). Ou texto colado do site do banco.
- **Colunas**: procura o cabeçalho (Data Mov., Descrição, Débito/Crédito, Montante, Saldo, Estado, Comissão…); sem cabeçalho, decide pelos valores. Se não tiver a certeza, pede para escolher; a escolha fica em `localStorage["caderneta.bxMap"]`.
- **Emparelhar**: cada linha procura um movimento (ou transferência) do mesmo tipo, com valor igual (ou até 2%/0,50 €), data até 10 dias, de preferência na mesma conta ou sem conta, com descrição parecida. Mesmo valor + até 3 dias + mesma conta = "já registado"; o resto = "a confirmar". Cada movimento só emparelha com uma linha.
- **Chave** de cada linha = conta|data|cêntimos|descrição|nº (repetidas no mesmo dia contam). Fica em `tx.bk` (ou `xfer.bks`), por isso reimportar o mesmo período não duplica.
- **Saldos**: linhas com data anterior ao dia em que o saldo da conta foi acertado não mexem no saldo (já estão lá dentro). Se o extrato tiver saldo, compara com a Caderneta e deixa acertar `acct.base`.
- **Desfazer**: `localStorage["caderneta.bxLast"]` guarda os ids novos e o estado anterior do que mudou.
- **Linhas iguais**: mudar a categoria ou a decisão (novo, ignorar, transferência) de uma linha muda também as outras com o mesmo nome e tipo (menos as já ligadas a um movimento).
- **PDF da Revolut**: a secção "Transações pendentes" é ignorada; os valores vêm do bloco de números no fim da linha; o sinal vem da diferença de saldo (deteta se a ordem é crescente ou decrescente).
- **Saldo final**: calculado pela ordem original das linhas do extrato (não pela lista ordenada por data), para acertar quando há várias linhas no mesmo dia.
