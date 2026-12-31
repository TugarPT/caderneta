/* Análise da XTB — motor puro. Recebe as posições da XTB já com as contas de cada uma (posStats da app)
   L = [{i, s}]: i = documento inv (name, ticker, cls, demo, buyDate, sales[{d,q,v,c,g}], divs[{d,a}]),
   s = {qty, val, inv, basis, real, unreal, tot, income, realized, closed}. today = "AAAA-MM-DD". */
var XA=(function(){
const r2=v=>Math.round(v*100)/100;
const ymOf=d=>String(d||"").slice(0,7);
function addMonths(key,n){let [y,m]=key.split("-").map(Number);m+=n;while(m<1){m+=12;y--}while(m>12){m-=12;y++}return y+"-"+String(m).padStart(2,"0")}
/* dinheiro que entrou no bolso: cada dividendo e cada venda com data */
function events(L){const ev=[];let undated=0,undatedN=0;
  L.forEach(({i})=>{const base={id:i.id,name:i.name||i.ticker||"",ticker:i.ticker||"",demo:!!i.demo};
    (Array.isArray(i.divs)?i.divs:[]).forEach(d=>{if(d&&d.d&&+d.a)ev.push(Object.assign({k:"div",d:d.d,a:+d.a},base))});
    (Array.isArray(i.sales)?i.sales:[]).forEach(x=>{if(!x)return;if(!x.d){undated+=+x.g||0;undatedN++;return}
      ev.push(Object.assign({k:"sale",d:x.d,a:+x.g||0,v:+x.v||0,c:+x.c||0,q:+x.q||0},base))})});
  ev.sort((a,b)=>b.d.localeCompare(a.d));return{ev,undated:r2(undated),undatedN}}
function bucket(key,label){return{key,label,div:0,gain:0,loss:0,ev:[]}}
function addEv(b,e){if(e.k==="div")b.div+=e.a;else if(e.a>=0)b.gain+=e.a;else b.loss+=e.a;b.ev.push(e)}
/* últimos n meses, o mais antigo primeiro, a acabar no mês de hoje */
function months(ev,today,n){const end=ymOf(today),B=[];for(let k=n-1;k>=0;k--)B.push(bucket(addMonths(end,-k)));
  const by=new Map(B.map(b=>[b.key,b]));ev.forEach(e=>{const b=by.get(ymOf(e.d));if(b)addEv(b,e)});return B}
/* um balde por ano, do primeiro ano com movimentos até ao ano de hoje */
function years(ev,today){const yT=+String(today).slice(0,4);if(!ev.length)return[];
  const y0=Math.min(yT,...ev.map(e=>+e.d.slice(0,4))),B=[];for(let y=y0;y<=yT;y++)B.push(bucket(String(y)));
  const by=new Map(B.map(b=>[b.key,b]));ev.forEach(e=>{const b=by.get(e.d.slice(0,4));if(b)addEv(b,e)});return B}
/* IRS sobre as mais-valias de um ano: ganhos e perdas do mesmo ano compensam-se, taxa autónoma */
function tax(ev,year,rate){const y=String(year),S=ev.filter(e=>e.k==="sale"&&e.d.startsWith(y)),D=ev.filter(e=>e.k==="div"&&e.d.startsWith(y));
  const gains=S.filter(e=>e.a>0).reduce((a,e)=>a+e.a,0),losses=S.filter(e=>e.a<0).reduce((a,e)=>a+e.a,0),net=gains+losses;
  return{year:y,n:S.length,sold:r2(S.reduce((a,e)=>a+e.v,0)),cost:r2(S.reduce((a,e)=>a+e.c,0)),gains:r2(gains),losses:r2(losses),net:r2(net),irs:r2(Math.max(0,net)*(rate==null?.28:rate)),div:r2(D.reduce((a,e)=>a+e.a,0)),nDiv:D.length}}
/* vendas: quantas deram lucro, a melhor e a pior */
function salesStats(ev){const S=ev.filter(e=>e.k==="sale");if(!S.length)return{n:0};
  const W=S.filter(e=>e.a>0),Lo=S.filter(e=>e.a<0),by=[...S].sort((a,b)=>b.a-a.a);
  return{n:S.length,wins:W.length,losses:Lo.length,rate:W.length/S.length,avgWin:W.length?r2(W.reduce((a,e)=>a+e.a,0)/W.length):0,avgLoss:Lo.length?r2(Lo.reduce((a,e)=>a+e.a,0)/Lo.length):0,best:by[0],worst:by[by.length-1],net:r2(S.reduce((a,e)=>a+e.a,0))}}
/* peso de cada posição aberta e "número efetivo" de posições (1 / soma dos pesos ao quadrado) */
function concentration(L){const O=L.filter(x=>!x.s.closed&&x.s.val>0),tot=O.reduce((a,x)=>a+x.s.val,0);
  if(!tot)return{n:0,tot:0,rows:[],cls:[]};
  const rows=O.map(x=>({id:x.i.id,name:x.i.name||x.i.ticker||"",ticker:x.i.ticker||"",cls:x.i.cls||"Outro",demo:!!x.i.demo,val:x.s.val,w:x.s.val/tot})).sort((a,b)=>b.w-a.w);
  const byC={};rows.forEach(r=>byC[r.cls]=(byC[r.cls]||0)+r.val);
  return{n:rows.length,tot,rows,top1:rows[0].w,top3:rows.slice(0,3).reduce((a,r)=>a+r.w,0),eff:1/rows.reduce((a,r)=>a+r.w*r.w,0),
    cls:Object.entries(byC).map(([c,v])=>({cls:c,val:v,w:v/tot})).sort((a,b)=>b.w-a.w)}}
/* resultado de cada posição (real + potencial), aberta ou fechada */
function contributors(L){return L.filter(x=>x.s.basis>0||x.s.tot).map(({i,s})=>({id:i.id,name:i.name||i.ticker||"",ticker:i.ticker||"",cls:i.cls||"Outro",demo:!!i.demo,closed:!!s.closed,
  tot:s.tot,real:s.real,unreal:s.unreal,val:s.val,inv:s.inv,basis:s.basis,pct:s.basis?s.tot/s.basis:0,since:i.buyDate||null}))}
function sumDiv(ev,from,to){return r2(ev.filter(e=>e.k==="div"&&e.d>=from&&e.d<=to).reduce((a,e)=>a+e.a,0))}
function analyze(L,today){const T={val:0,inv:0,basis:0,real:0,unreal:0,income:0,realized:0,open:0,closed:0};
  L.forEach(({s})=>{T.val+=s.val;T.inv+=s.inv;T.basis+=s.basis;T.real+=s.real;T.unreal+=s.unreal;T.income+=s.income;T.realized+=s.realized;s.closed?T.closed++:T.open++});
  T.tot=T.real+T.unreal;T.totPct=T.basis?T.tot/T.basis:null;
  const E=events(L),d=new Date(today+"T12:00:00Z");d.setUTCFullYear(d.getUTCFullYear()-1);const yAgo=d.toISOString().slice(0,10);
  const div12=sumDiv(E.ev,yAgo>today?today:addDay(yAgo),today);
  const first=L.map(x=>x.i.buyDate).filter(Boolean).sort()[0]||null;
  return{T,first,ev:E.ev,undated:E.undated,undatedN:E.undatedN,div12,yield12:T.val?div12/T.val:null,
    conc:concentration(L),pos:contributors(L),sales:salesStats(E.ev)}}
function addDay(d){const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+1);return x.toISOString().slice(0,10)}
return{analyze,events,months,years,tax,salesStats,concentration,contributors,addMonths};
})();
if(typeof module!=="undefined")module.exports=XA;
