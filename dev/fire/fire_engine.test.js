const test=require("node:test"),assert=require("node:assert/strict"),FI=require("./fire_engine.js");
const near=(a,b,e=1)=>assert.ok(Math.abs(a-b)<=e,`${a} ≈ ${b}`);
test("número FIRE = despesa anual / taxa de levantamento",()=>{assert.equal(FI.target({exp:1500,swr:4}),450000)});
test("sem rendimento: anos = falta / poupança",()=>{const r=FI.run({age:30,exp:1000,save:1000,cap:0,ret:0,swr:4});assert.equal(r.months,300);assert.equal(r.age,55)});
test("já lá está",()=>{const r=FI.run({age:40,exp:1000,save:0,cap:400000,ret:3,swr:4});assert.equal(r.months,0);assert.equal(r.age,40)});
test("nunca chega",()=>{const r=FI.run({age:60,exp:3000,save:10,cap:0,ret:0,swr:4,until:100});assert.equal(r.months,null);assert.equal(r.series.at(-1).age,100)});
test("taxa mensal composta dá a anual",()=>{near((1+FI.mrate(5))**12,1.05,1e-12)});
test("com rendimento chega mais cedo",()=>{const a=FI.run({age:30,exp:1500,save:800,cap:20000,ret:0,swr:4}),b=FI.run({age:30,exp:1500,save:800,cap:20000,ret:5,swr:4});assert.ok(b.months<a.months)});
test("saveFor é o inverso de run",()=>{const p={age:30,exp:1500,cap:20000,ret:5,swr:4},s=FI.saveFor(p,50);const r=FI.run(Object.assign({},p,{save:s}));near(r.age,50,1/12+1e-9)});
test("coast",()=>{near(FI.coast({age:36,exp:1000,ret:5,swr:4}),300000/1.05**30,1e-6)});
test("histórico: média com meses vazios, sem o mês corrente",()=>{
  const T=[{date:"2026-09-05",type:"in",amount:2000},{date:"2026-09-10",type:"out",amount:1000},{date:"2026-11-10",type:"out",amount:500},{date:"2026-11-28",type:"in",amount:2000},{date:"2026-12-01",type:"out",amount:9999},{date:"2026-10-02",type:"out",amount:300,cat:"Investimento"}];
  const h=FI.history(T,"2026-12-13",t=>t.type==="out"&&t.cat!=="Investimento");assert.equal(h.n,3);near(h.exp,500,1e-9);near(h.save,(4000-1500)/3,1e-9)});
