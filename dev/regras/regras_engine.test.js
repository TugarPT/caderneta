const test=require("node:test"),assert=require("node:assert/strict"),CR=require("./regras_engine.js");
const R=[{id:"a",match:"continente",type:"out",cat:"Supermercado",at:1},{id:"b",match:"continente bom dia",type:"out",cat:"Restauração",at:2},
  {id:"c",match:"bp",type:"out",cat:"Combustível",at:3},{id:"d",match:"salario",type:"in",cat:"Salário",at:4},{id:"e",match:"edp",type:"any",cat:"Contas",sub:"Luz",at:5}];
test("encontra pelo início da palavra, sem acentos nem maiúsculas",()=>{
  assert.equal(CR.find(R,"COMPRA CONTINENTE MODELO 1234","out").id,"a");
  assert.equal(CR.find(R,"Salário dezembro","in").id,"d");
  assert.equal(CR.find(R,"Salário dezembro","out"),null);});
test("o padrão mais comprido ganha",()=>{assert.equal(CR.find(R,"Continente Bom Dia Lumiar","out").id,"b")});
test("padrões curtos só como palavra inteira",()=>{assert.equal(CR.find(R,"BP Gaia","out").id,"c");assert.equal(CR.find(R,"Transf BPI","out"),null)});
test("tipo any serve para os dois",()=>{assert.equal(CR.find(R,"EDP Comercial","in").sub,"Luz");assert.equal(CR.find(R,"EDP Comercial","out").id,"e")});
test("não confunde meio de palavra",()=>{assert.equal(CR.find(R,"incontinente","out"),null)});
test("changes e affected",()=>{const T=[{type:"out",desc:"Continente",cat:"Outros"},{type:"out",desc:"Continente",cat:"Supermercado"},{type:"in",desc:"Continente",cat:"Outros"},{type:"out",desc:"x",bdesc:"COMPRA CONTINENTE",cat:"Lazer"}];
  assert.equal(CR.affected(R[0],T).length,3);assert.equal(CR.changes(R[0],T).length,2)});
test("key tira ruído bancário",()=>{assert.equal(CR.key("COMPRA 1234 PINGO DOCE LISBOA"),"pingo doce");assert.equal(CR.key("MB WAY 912"),"")});
test("suggest: comerciante repetido na mesma categoria e sem regra",()=>{
  const T=[1,2,3].map(i=>({type:"out",desc:"Pingo Doce "+i,cat:"Supermercado"})).concat([1,2,3].map(()=>({type:"out",desc:"Continente",cat:"Supermercado"})),[1,2,3].map(i=>({type:"out",desc:"Galp",cat:i<2?"Lazer":"Compras"})));
  const s=CR.suggest(T,R);assert.equal(s.length,1);assert.deepEqual([s[0].match,s[0].cat,s[0].n],["pingo doce","Supermercado",3])});
test("subcategorias e sugestões",()=>{const L=[{type:"out",parent:"Casa",name:"Luz"},{type:"out",parent:"Casa",name:"Água"},{type:"in",parent:"Casa",name:"X"}];
  assert.deepEqual(CR.subsOf(L,"out","Casa"),["Água","Luz"]);assert.ok(!CR.suggestions("out","Casa",["agua","Luz"]).includes("Água"));assert.ok(CR.suggestions("out","Casa",[]).includes("Gás"))});
test("split soma por subcategoria, sem subcategoria no fim",()=>{const T=[{cat:"Casa",sub:"Luz",amount:40},{cat:"Casa",amount:500},{cat:"Casa",sub:"Água",amount:20},{cat:"Casa",sub:"Luz",amount:10},{cat:"Lazer",amount:9}];
  assert.deepEqual(CR.split(T,"Casa"),[["Luz",50],["Água",20],["",500]])});
