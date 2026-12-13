/* Independência financeira (FIRE) — motor puro, valores a preços de hoje (rendimento real = já sem inflação).
   p = {age, exp (despesa por mês), save (poupança por mês), cap (capital de partida), ret (% real ao ano), swr (% levantamento seguro), until (idade máx.)} */
var FI=(function(){
function target(p){return p.swr>0?p.exp*12/(p.swr/100):Infinity}
function mrate(ret){return Math.pow(1+ret/100,1/12)-1}
/* mês a mês: juros sobre o capital e depois a poupança do mês */
function run(p){const T=target(p),r=mrate(p.ret||0),max=Math.max(0,Math.round(((p.until||100)-p.age)*12));
  let c=+p.cap||0,m=0,hit=c>=T?0:null;const pts=[{m:0,age:p.age,c}];
  for(m=1;m<=max;m++){c=c*(1+r)+(+p.save||0);if(c<0)c=0;if(hit==null&&c>=T)hit=m;if(m%12===0||m===max)pts.push({m,age:p.age+m/12,c})}
  return{target:T,months:hit,age:hit==null?null:p.age+hit/12,series:pts,progress:T>0&&isFinite(T)?Math.max(0,(+p.cap||0)/T):0}}
/* Coast FIRE: capital que hoje, sem poupar mais nada, chega ao número FIRE na idade da reforma (66) */
function coast(p,at){at=at||66;const n=Math.max(0,at-p.age);return target(p)/Math.pow(1+(p.ret||0)/100,n)}
/* poupança por mês necessária para chegar ao alvo numa idade */
function saveFor(p,age){const n=Math.round((age-p.age)*12);if(n<=0)return null;const r=mrate(p.ret||0),T=target(p),g=Math.pow(1+r,n);
  const need=(T-(+p.cap||0)*g)/(r?(g-1)/r:n);return Math.max(0,need)}
/* médias do histórico: meses completos com movimentos, até 12, sem o mês corrente */
function history(txs,today,isOutFn){const cur=today.slice(0,7),by=new Map();
  for(const t of txs){if(!t.date||t.date.slice(0,7)>=cur)continue;const k=t.date.slice(0,7);let o=by.get(k);if(!o)by.set(k,o={i:0,o:0});
    if(t.type==="in")o.i+=+t.amount||0;else if(isOutFn(t))o.o+=+t.amount||0}
  const ks=[...by.keys()].sort().slice(-12);if(!ks.length)return{n:0,exp:0,inc:0,save:0};
  /* conta os meses vazios entre o primeiro e o último para não inflacionar a média */
  const [y0,m0]=ks[0].split("-").map(Number),[y1,m1]=ks[ks.length-1].split("-").map(Number),n=(y1-y0)*12+(m1-m0)+1;
  let i=0,o=0;for(const k of ks){i+=by.get(k).i;o+=by.get(k).o}
  return{n,exp:o/n,inc:i/n,save:(i-o)/n,from:ks[0],to:ks[ks.length-1]}}
return{target,mrate,run,coast,saveFor,history};
})();
if(typeof module!=="undefined")module.exports=FI;
