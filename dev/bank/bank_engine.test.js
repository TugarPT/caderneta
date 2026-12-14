const test=require("node:test"),assert=require("node:assert/strict"),BK=require("./bank_engine.js");

test("parseAmt",()=>{
  const c=[["1.234,56",1234.56],["-12,50 €",-12.5],["(12,50)",-12.5],["12.50",12.5],["1,234.56",1234.56],["12,50 D",-12.5],["12,50 C",12.5],["- 7,00",-7],["1 234,00",1234],["3",3],["",NaN],["abc",NaN],[-4.2,-4.2],["12,5",12.5],["1.000",1000],["12-",-12]];
  for(const [i,o] of c){const v=BK.parseAmt(i);if(isNaN(o))assert.ok(isNaN(v),i);else assert.equal(v,o,i)}});
test("parseDate",()=>{
  assert.equal(BK.parseDate("05/12/2026","dmy"),"2026-12-05");
  assert.equal(BK.parseDate("12/05/2026","mdy"),"2026-12-05");
  assert.equal(BK.parseDate("2026-12-05 10:22:33"),"2026-12-05");
  assert.equal(BK.parseDate("05.12.26","dmy"),"2026-12-05");
  assert.equal(BK.parseDate(46361),"2026-12-05");
  assert.equal(BK.parseDate("05/12","dmy",2026),"2026-12-05");
  assert.equal(BK.parseDate("5 dez 2026"),"2026-12-05");
  assert.equal(BK.parseDate("31/02/2026","dmy"),null);
  assert.equal(BK.guessFmt(["13/01/2026","02/01/2026"]),"dmy");
  assert.equal(BK.guessFmt(["01/13/2026"]),"mdy")});
test("csv + deteção (Débito/Crédito, cabeçalho a meio)",()=>{
  const csv="Extrato de conta\nConta: PT50 0000\n\nData Mov.;Data Valor;Descrição;Débito;Crédito;Saldo\n01-12-2026;01-12-2026;COMPRA 1234 CONTINENTE LISBOA;23,45;;976,55\n02-12-2026;02-12-2026;TRF DE JOAO;;100,00;1.076,55\n03-12-2026;03-12-2026;\"PAG; NETFLIX\";12,99;;1.063,56\n";
  const {rows,delim}=BK.textRows(csv);assert.equal(delim,";");
  const D=BK.detect(rows);assert.equal(D.head,2);assert.equal(D.map.date,0);assert.equal(D.map.desc,2);assert.equal(D.map.deb,3);assert.equal(D.map.cred,4);assert.equal(D.map.bal,5);
  const X=BK.extract(rows,D.head,D.map);assert.equal(X.list.length,3);
  assert.deepEqual(X.list.map(e=>e.amt),[-23.45,100,-12.99]);assert.equal(X.list[2].desc,"PAG; NETFLIX");
  const E=BK.endBalance(X.list);assert.equal(E.bal,1063.56);assert.equal(E.date,"2026-12-03");assert.ok(E.ok)});
test("Revolut CSV (inglês, estado, comissão)",()=>{
  const csv="Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nCARD_PAYMENT,Current,2026-12-01 10:00:00,2026-12-02 09:00:00,Pingo Doce,-15.20,0.00,EUR,COMPLETED,84.80\nTOPUP,Current,2026-12-01 11:00:00,2026-12-01 11:00:00,Top-Up by *1234,50.00,0.00,EUR,COMPLETED,134.80\nCARD_PAYMENT,Current,2026-12-03 10:00:00,,Uber,-8.00,0.00,EUR,REVERTED,\nEXCHANGE,Current,2026-12-04 10:00:00,2026-12-04 10:00:00,Exchanged to USD,-10.00,0.20,EUR,COMPLETED,124.60\n";
  const {rows}=BK.textRows(csv),D=BK.detect(rows);
  assert.equal(D.map.date,2);assert.equal(D.map.desc,4);assert.equal(D.map.amt,5);assert.equal(D.map.fee,6);assert.equal(D.map.state,8);assert.equal(D.map.bal,9);
  const X=BK.extract(rows,D.head,D.map);assert.equal(X.list.length,3);assert.equal(X.skipped,1);assert.equal(X.list[2].amt,-10.2);
  assert.equal(BK.endBalance(X.list).bal,124.6)});
test("texto colado de PDF (sinal pelo saldo, ordem descendente)",()=>{
  const t="Data   Descrição    Montante   Saldo\n03.12 03.12 COMPRA 4421 LIDL ALMADA 18,40 1.081,60\n02.12 02.12 TRF DE MARIA SILVA 100,00 1.100,00\n01.12 01.12 DD EDP COMERCIAL 45,00 1.000,00\nSaldo final 1.081,60";
  const L=BK.lines(t,2026);assert.equal(L.length,3);
  assert.deepEqual(L.map(e=>e.amt),[-18.4,100,-45]);assert.equal(L[0].date,"2026-12-03");assert.equal(L[0].desc,"COMPRA 4421 LIDL ALMADA");
  assert.equal(BK.endBalance(L).bal,1081.6)});
test("tabela colada do site (tabs, valor com sinal)",()=>{
  const t="01/12/2026\tCOMPRA CONTINENTE\t-23,45\t976,55\n02/12/2026\tVENCIMENTO EMPRESA X\t1.500,00\t2.476,55";
  const {rows}=BK.textRows(t),D=BK.detect(rows);assert.equal(D.head,-1);
  const X=BK.extract(rows,D.head,D.map);assert.deepEqual(X.list.map(e=>e.amt),[-23.45,1500]);assert.equal(X.list[1].bal,2476.55)});
test("pretty e merchantKey",()=>{
  assert.equal(BK.pretty("COMPRA 1234 CONTINENTE LISBOA"),"Continente Lisboa");
  assert.equal(BK.pretty("MB WAY 912345678 JOAO"),"MB WAY Joao");
  assert.equal(BK.merchantKey("COMPRA 4421 LIDL ALMADA"),"lidl almada")});
test("categorias: histórico ganha às regras",()=>{
  const cats={out:["Supermercado","Restauração","Transportes","Outros"],in:["Salário","Outros"]};
  assert.equal(BK.guessCat({desc:"COMPRA CONTINENTE",amt:-5},new Map(),cats),"Supermercado");
  assert.equal(BK.guessCat({desc:"GALP AREEIRO",amt:-50},new Map(),cats),"Transportes");
  assert.equal(BK.guessCat({desc:"VENCIMENTO",amt:900},new Map(),cats),"Salário");
  const h=BK.catHistory([{kind:"tx",type:"out",desc:"Lidl almada",cat:"Restauração",date:"2026-01-01"}]);
  assert.equal(BK.guessCat({desc:"COMPRA 4421 LIDL ALMADA",amt:-3},h,cats),"Restauração")});
test("emparelhar: manual, já importado, a confirmar, transferências",()=>{
  const items=[
    {id:"t1",kind:"tx",type:"out",amount:23.45,desc:"Supermercado",date:"2026-12-02",acct:"A"},   /* 1 dia depois, mesmo valor */
    {id:"t2",kind:"tx",type:"out",amount:13,desc:"Netflix",date:"2026-12-03"},                     /* valor arredondado, sem conta */
    {id:"t3",kind:"tx",type:"in",amount:100,desc:"x",date:"2026-12-02",acct:"A",bk:"A|2026-12-02|10000|trfdejoao|1"}, /* já importado */
    {id:"t4",kind:"tx",type:"out",amount:23.45,desc:"Continente",date:"2026-12-01",acct:"B"},     /* outra conta */
    {id:"x1",kind:"xfer",from:"A",to:"B",amount:200,date:"2026-12-05"},
    {id:"d1",kind:"tx",type:"out",amount:9,desc:"demo",date:"2026-12-06",demo:true}];
  const L=BK.keys([
    {date:"2026-12-01",desc:"COMPRA 1234 CONTINENTE LISBOA",amt:-23.45},
    {date:"2026-12-02",desc:"TRF DE JOAO",amt:100},
    {date:"2026-12-03",desc:"PAG NETFLIX",amt:-12.99},
    {date:"2026-12-05",desc:"TRF P/ REVOLUT",amt:-200},
    {date:"2026-12-06",desc:"CAFE",amt:-9},
    {date:"2026-12-06",desc:"CAFE",amt:-9}],"A");
  assert.notEqual(L[4].key,L[5].key);
  BK.match(L,items,"A");
  assert.equal(L[0].st,"same");assert.equal(L[0].link,"t1");   /* t1 (mesma conta) ganha a t4 (outra conta) */
  assert.equal(L[1].st,"dup");assert.equal(L[1].link,"t3");
  assert.equal(L[2].st,"maybe");assert.equal(L[2].link,"t2");assert.equal(L[2].def,"link");
  assert.equal(L[3].st,"same");assert.equal(L[3].link,"x1");
  assert.equal(L[4].st,"new");assert.equal(L[5].st,"new")});
test("um movimento manual só emparelha com uma linha",()=>{
  const items=[{id:"t1",kind:"tx",type:"out",amount:2,desc:"Café",date:"2026-12-01"}];
  const L=BK.keys([{date:"2026-12-01",desc:"CAFE",amt:-2},{date:"2026-12-01",desc:"CAFE",amt:-2}],"A");
  BK.match(L,items,"A");assert.equal(L.filter(e=>e.link==="t1").length,1);assert.equal(L.filter(e=>e.st==="new").length,1)});
test("pretty com prefixos",()=>{
  assert.equal(BK.pretty("DD EDP COMERCIAL"),"Déb. direto EDP Comercial");
  assert.equal(BK.pretty("TRF P/ REVOLUT"),"Transf. para Revolut");
  assert.equal(BK.pretty("Pingo Doce"),"Pingo Doce");
  assert.equal(BK.pretty("COMPRA"),"Compra")});
test("valores sem sinal numa coluna: sinal por palavras/saldo",()=>{
  const {rows}=BK.textRows("12/12/2026\tCAFE CENTRAL\t2,10\n11/12/2026\tCOMPRA FNAC\t49,99\n10/12/2026\tTRANSFERENCIA DE ANA\t20,00");
  const D=BK.detect(rows),X=BK.extract(rows,D.head,D.map);assert.deepEqual(X.list.map(e=>e.amt),[-2.1,-49.99,20])});
test("PDF tipo Revolut: secção pendentes ignorada, colunas retirado/recebido, ordem crescente",()=>{
  const t=["Resumo do saldo","Conta (Conta Corrente)   1,00€   30,00€   50,00€   21,00€",
    "Transações pendentes de 1 de janeiro de 2026 a 10 de dezembro de 2026","Data de início   Descrição   Dinheiro retirado   Dinheiro recebido",
    "09/12/2026   Cafe Teste   0,50€","Para: Cafe Teste, Lisboa",
    "Operações da conta de 1 de janeiro de 2026 a 10 de dezembro de 2026","Data   Descrição   Dinheiro retirado   Dinheiro recebido   Saldo",
    "01/12/2026   Carregamento com cartão *1111   50,00€   51,00€","De: *1111",
    "02/12/2026   Lidl   20,00€   31,00€","Cartão: 400000******0000",
    "03/12/2026   Transferência para ANA EXEMPLO 10,00€   21,00€"].join("\n");
  const L=BK.lines(t,2026);
  assert.deepEqual(L.map(e=>e.amt),[50,-20,-10]);assert.equal(BK.endBalance(L).bal,21);
  assert.equal(BK.pretty(L[0].desc),"Carregamento com cartão *1111")});
test("saldo final não depende da ordem da lista",()=>{
  const L=[{date:"2026-12-12",amt:-.35,bal:24.43,row:2},{date:"2026-12-01",amt:20,bal:20.42,row:0},{date:"2026-12-12",amt:-.35,bal:24.08,row:3},{date:"2026-12-05",amt:4.36,bal:24.78,row:1}];
  assert.equal(BK.endBalance(L).bal,24.08)});
test("CSV tipo Abanca (Data;Descritivo;Saldo;Montante, valores com EUR, rodapé)",()=>{
  const csv="Data;Descritivo;Saldo;Montante;Data de operação;Data valor\n14-12-2026;TPA-LIDL 2920 TRIGNAC;100.00 EUR;-2.56 EUR;2026-12-14T00:00:00;2026-12-12T00:00:00\n12-12-2026;TPA-03-TRANSACCOES BXV - VIA VERDE;102.56 EUR;-6.39 EUR;2026-12-14T00:00:00;2026-12-11T00:00:00\n10-12-2026;EMPRESA EXEMPLO,SA;108.95 EUR;50.0 EUR;2026-12-10T00:00:00;2026-12-10T00:00:00\n09-12-2026;ATM-R Exemplo, 12 Lisboa;58.95 EUR;-20.0 EUR;2026-12-09T00:00:00;2026-12-09T00:00:00\n\nInformamos que este depósito está garantido.\n";
  const {rows}=BK.textRows(csv),D=BK.detect(rows),X=BK.extract(rows,D.head,D.map);
  assert.equal(D.map.desc,1);assert.equal(D.map.amt,3);assert.equal(D.map.bal,2);
  assert.deepEqual(X.list.map(e=>e.amt),[-2.56,-6.39,50,-20]);assert.equal(BK.endBalance(X.list).bal,100);
  assert.equal(BK.pretty(X.list[0].desc),"Lidl Trignac");assert.equal(BK.pretty(X.list[1].desc),"Via Verde");
  assert.equal(BK.pretty(X.list[2].desc),"Empresa Exemplo, SA");assert.ok(BK.pretty(X.list[3].desc).startsWith("Levantamento"))});
