/* Regras automáticas de categoria + subcategorias (motor puro, sem DOM).
   Regra  = {id, kind:"crule", match:"continente", type:"out"|"in"|"any", cat, sub?}
   Subcat = {id, kind:"subcat", type:"out"|"in", parent:"Casa", name:"Luz"} ; movimento ganha tx.sub */
var CR=(function(){
function norm(s){return String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()}
function esc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}
/* "contém" a partir do início de uma palavra: «contin» apanha «CONTINENTE MODELO», «bp» não apanha «BPI»? apanha, por isso
   padrões curtos (≤3) têm de ser a palavra inteira */
function hit(pat,desc){const p=norm(pat),n=norm(desc);if(!p||!n)return false;
  const re=new RegExp("(?:^| )"+esc(p)+(p.length<=3?"(?: |$)":""));return re.test(n)}
/* a regra mais específica (padrão mais comprido) ganha; empate: a mais recente */
function sorted(rules){return rules.slice().sort((a,b)=>norm(b.match).length-norm(a.match).length||(b.at||0)-(a.at||0))}
function find(rules,desc,type){if(!desc)return null;for(const r of sorted(rules||[])){if(r.type!=="any"&&r.type!==type)continue;if(hit(r.match,desc))return r}return null}
/* que movimentos já registados uma regra apanha (e quais mudariam) */
function affected(rule,txs){return (txs||[]).filter(t=>(rule.type==="any"||t.type===rule.type)&&(hit(rule.match,t.desc)||hit(rule.match,t.bdesc)))}
function changes(rule,txs){return affected(rule,txs).filter(t=>t.cat!==rule.cat||(t.sub||"")!==(rule.sub||""))}
/* nome do comerciante para propor uma regra: primeiras 1-2 palavras sem números nem ruído bancário */
const NOISE=/\b(compra|compras|pag|pagamento|pagto|trf|transf|transferencia|mb|way|mbway|multibanco|cartao|card|visa|debito|credito|dd|lev|levantamento|pt|lisboa|porto|sa|lda|unipessoal|www|com|e|de|do|da|dos|das)\b/g;
function key(desc){const n=norm(desc).replace(/\d+/g," ").replace(NOISE," ").replace(/\b[a-z]\b/g," ").replace(/\s+/g," ").trim();
  return n.split(" ").filter(Boolean).slice(0,2).join(" ")}
/* sugestões: o mesmo comerciante ≥ min vezes, quase sempre na mesma categoria, sem regra que o apanhe */
function suggest(txs,rules,min){min=min||3;const g=new Map();
  for(const t of txs||[]){if(!t.cat)continue;const k=key(t.desc||t.bdesc);if(!k||k.length<3)continue;
    const id=t.type+"|"+k;let o=g.get(id);if(!o)g.set(id,o={k,type:t.type,n:0,c:{}});o.n++;const c=t.cat+"\u0001"+(t.sub||"");o.c[c]=(o.c[c]||0)+1}
  const out=[];for(const o of g.values()){if(o.n<min)continue;const [cs,cn]=Object.entries(o.c).sort((a,b)=>b[1]-a[1])[0];
    if(cn/o.n<.75)continue;const [cat,sub]=cs.split("\u0001");
    if(find(rules,o.k,o.type))continue;if(cat==="Outros")continue;out.push({match:o.k,type:o.type,cat,sub:sub||"",n:o.n})}
  return out.sort((a,b)=>b.n-a.n)}
/* subcategorias */
function subsOf(list,type,parent){return (list||[]).filter(s=>s.type===type&&s.parent===parent).map(s=>s.name).sort((a,b)=>a.localeCompare(b,"pt"))}
const SUGG={out:{"Casa":["Renda","Prestação","Luz","Água","Gás","Condomínio","Obras","Limpeza","Mobília"],
  "Contas":["Internet","Telemóvel","Televisão","Luz","Água","Gás"],"Supermercado":["Mercearia","Talho","Peixaria","Frutaria","Higiene","Limpeza"],
  "Restauração":["Almoço","Jantar","Café","Takeaway","Entregas"],"Transportes":["Passe","Portagens","Estacionamento","Uber / Bolt","Manutenção","Comboio"],
  "Saúde":["Farmácia","Consultas","Dentista","Análises","Óculos","Seguro de saúde"],"Lazer":["Cinema","Concertos","Livros","Jogos","Saídas"],
  "Compras":["Casa","Eletrónica","Online","Outras"],"Educação":["Propinas","Livros","Cursos","Material"],"Combustível":["Gasóleo","Gasolina","Carregamento elétrico"],
  "Viagens":["Voos","Alojamento","Comida","Passeios"],"Seguros":["Carro","Casa","Vida","Saúde"],"Impostos":["IRS","IMI","IUC","Selo"],
  "Crianças":["Escola","Roupa","Atividades","Brinquedos"],"Animais":["Comida","Veterinário","Acessórios"],"Desporto":["Ginásio","Equipamento","Inscrições"]},
  in:{"Salário":["Ordenado","Subsídio de férias","Subsídio de Natal","Prémio","Horas extra"],"Rendas":["Casa","Garagem","Quarto"],"Reembolsos":["IRS","Seguro","Despesas de trabalho"]}};
function suggestions(type,parent,have){const L=(SUGG[type]||{})[parent]||[],h=new Set((have||[]).map(norm));return L.filter(x=>!h.has(norm(x)))}
/* soma por subcategoria dentro de uma categoria (o que não tem fica em "Sem subcategoria") */
function split(txs,parent){const m=new Map();for(const t of txs)if(t.cat===parent){const k=t.sub||"";m.set(k,(m.get(k)||0)+(+t.amount||0))}
  return [...m.entries()].sort((a,b)=>(a[0]==="")-(b[0]==="")||b[1]-a[1])}
return{norm,hit,find,sorted,affected,changes,key,suggest,subsOf,suggestions,split,SUGG};
})();
if(typeof module!=="undefined")module.exports=CR;
