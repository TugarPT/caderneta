const test=require("node:test"),assert=require("node:assert/strict"),XA=require("./xtban_engine.js");
const st=(o)=>Object.assign({qty:0,val:0,inv:0,basis:0,real:0,unreal:0,tot:0,income:0,realized:0,closed:false},o);
const L=[
  {i:{id:"a",name:"Vanguard FTSE All-World",ticker:"VWCE",cls:"ETF",buyDate:"2024-03-10",divs:[{d:"2026-06-20",a:12.5},{d:"2025-12-20",a:10}],sales:[{d:"2026-02-01",q:2,v:250,c:200,g:50}]},
   s:st({qty:10,val:1300,inv:1000,basis:1200,real:72.5,unreal:300,tot:372.5,income:22.5,realized:50})},
  {i:{id:"b",name:"Tesla",ticker:"TSLA",cls:"Ações",buyDate:"2025-01-05",divs:[],sales:[{d:"2026-05-02",q:1,v:180,c:300,g:-120},{d:"2025-07-01",q:1,v:400,c:300,g:100}]},
   s:st({qty:2,val:500,inv:600,basis:1200,real:-20,unreal:-100,tot:-120,realized:-20})},
  {i:{id:"c",name:"Apple",ticker:"AAPL",cls:"Ações",buyDate:"2023-01-01",sales:[{q:3,v:600,c:400,g:200},{d:"2024-11-11",q:1,v:150,c:100,g:50}]},
   s:st({val:0,basis:500,real:250,tot:250,realized:250,closed:true})}];
test("totais e resultado",()=>{const A=XA.analyze(L,"2026-12-31");
  assert.equal(A.T.val,1800);assert.equal(A.T.tot,502.5);assert.equal(A.T.open,2);assert.equal(A.T.closed,1);
  assert.ok(Math.abs(A.T.totPct-502.5/2900)<1e-12);assert.equal(A.first,"2023-01-01")});
test("vendas sem data ficam de fora dos gráficos mas contam-se",()=>{const A=XA.analyze(L,"2026-12-31");
  assert.equal(A.undated,200);assert.equal(A.undatedN,1);assert.equal(A.ev.filter(e=>e.k==="sale").length,4)});
test("dividendos dos últimos 12 meses e rendimento",()=>{const A=XA.analyze(L,"2026-12-31");
  assert.equal(A.div12,12.5);assert.ok(Math.abs(A.yield12-12.5/1800)<1e-12);
  assert.equal(XA.analyze(L,"2026-12-19").div12,22.5);assert.equal(XA.analyze(L,"2026-12-20").div12,12.5)});
test("concentração",()=>{const C=XA.concentration(L);assert.equal(C.n,2);assert.equal(C.rows[0].id,"a");
  assert.ok(Math.abs(C.top1-1300/1800)<1e-12);assert.ok(Math.abs(C.eff-1/((13/18)**2+(5/18)**2))<1e-9);
  assert.deepEqual(C.cls.map(c=>c.cls),["ETF","Ações"]);assert.equal(XA.concentration([]).n,0)});
test("meses: janela de 12 acaba no mês de hoje",()=>{const {ev}=XA.events(L),M=XA.months(ev,"2026-12-31",12);
  assert.equal(M.length,12);assert.equal(M[0].key,"2026-01");assert.equal(M[11].key,"2026-12");
  const fev=M.find(b=>b.key==="2026-02"),mai=M.find(b=>b.key==="2026-05"),jun=M.find(b=>b.key==="2026-06");
  assert.equal(fev.gain,50);assert.equal(mai.loss,-120);assert.equal(jun.div,12.5);
  assert.equal(XA.months(ev,"2026-02-10",3)[0].key,"2025-12")});
test("anos: do primeiro movimento até hoje, sem buracos",()=>{const {ev}=XA.events(L),Y=XA.years(ev,"2026-12-31");
  assert.deepEqual(Y.map(b=>b.key),["2024","2025","2026"]);assert.equal(Y[1].div,10);assert.equal(Y[1].gain,100);assert.deepEqual(XA.years([],"2026-01-01"),[])});
test("IRS: ganhos e perdas do mesmo ano compensam-se",()=>{const {ev}=XA.events(L);
  const t26=XA.tax(ev,2026);assert.equal(t26.gains,50);assert.equal(t26.losses,-120);assert.equal(t26.net,-70);assert.equal(t26.irs,0);assert.equal(t26.div,12.5);
  const t25=XA.tax(ev,2025);assert.equal(t25.net,100);assert.equal(t25.irs,28);assert.equal(t25.sold,400);assert.equal(XA.tax(ev,2020).n,0)});
test("vendas: taxa de acerto, melhor e pior",()=>{const S=XA.salesStats(XA.events(L).ev);
  assert.equal(S.n,4);assert.equal(S.wins,3);assert.equal(S.losses,1);assert.equal(S.rate,.75);assert.equal(S.best.a,100);assert.equal(S.worst.a,-120);assert.equal(XA.salesStats([]).n,0)});
test("addMonths atravessa anos",()=>{assert.equal(XA.addMonths("2026-01",-1),"2025-12");assert.equal(XA.addMonths("2025-11",3),"2026-02")});
