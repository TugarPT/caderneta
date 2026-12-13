#!/usr/bin/env python3
"""Temas: cor de destaque (6 cores) e fundo escuro azul-noite ou preto (OLED), além do Automático/Claro/Escuro que já havia.

Uso: python3 tema_patch.py in.html out.html   (idempotente: marcador id="thSw")
Fica em localStorage (por aparelho): caderneta.theme (auto|light|dark), caderneta.accent, caderneta.dbg (navy|black).
Um script no <head> aplica tudo antes de desenhar a página (sem piscar a branco) e a barra do Android (meta theme-color)
acompanha o fundo.
"""
import sys

src = open(sys.argv[1], encoding="utf8").read()
if 'id="thSw"' in src:
    sys.exit("already patched")

def rep(old, new, count=1):
    global src
    n = src.count(old)
    if n != count:
        sys.exit("anchor count %d != %d: %s" % (n, count, old[:100]))
    src = src.replace(old, new)

# [nome, rótulo, claro (accent, soft, ink), escuro (accent, soft, ink)]
AC = [
    ("azul", "Azul", ("#2446c7", "#e2e8fb", "#ffffff"), ("#3b82f6", "#12305a", "#ffffff")),
    ("verde", "Verde", ("#0f7a55", "#d9f0e5", "#ffffff"), ("#10a36f", "#0f3a2c", "#ffffff")),
    ("violeta", "Violeta", ("#6a3fd0", "#ebe3fb", "#ffffff"), ("#8b5cf6", "#2a1f55", "#ffffff")),
    ("laranja", "Laranja", ("#c2410c", "#fbe4d8", "#ffffff"), ("#f97316", "#43230f", "#1b0f06")),
    ("rosa", "Rosa", ("#be185d", "#fae0eb", "#ffffff"), ("#ec4899", "#46162f", "#ffffff")),
    ("grafite", "Grafite", ("#334155", "#e2e8f0", "#ffffff"), ("#cbd5e1", "#1e293b", "#0f172a")),
]
v = lambda t: "--accent:%s;--accent-soft:%s;--accent-ink:%s" % t
css = ["/* temas: cor de destaque e fundo preto */"]
for k, _, L, D in AC[1:]:
    css.append(':root[data-accent="%s"]{%s}' % (k, v(L)))
    css.append('@media (prefers-color-scheme: dark){:root[data-accent="%s"]:not([data-theme="light"]){%s}}' % (k, v(D)))
    css.append(':root[data-theme="dark"][data-accent="%s"]{%s}' % (k, v(D)))
BLK = "--bg:#000000;--surface:#0b0b0d;--surface-2:#151518;--line:#26262c;--shadow:0 1px 2px rgba(0,0,0,.5),0 8px 28px -14px rgba(0,0,0,.9)"
css.append('@media (prefers-color-scheme: dark){:root[data-dbg="black"]:not([data-theme="light"]){%s}}' % BLK)
css.append(':root[data-theme="dark"][data-dbg="black"]{%s}' % BLK)
css.append('.th-sw{display:flex;gap:8px;flex-wrap:wrap}'
           '.th-sw button{width:34px;height:34px;border-radius:50%;border:2px solid var(--surface);outline:2px solid transparent;background:var(--sw);cursor:pointer;padding:0;display:grid;place-items:center;color:#fff;transition:transform .12s}'
           '.th-sw button:hover{transform:scale(1.08)}'
           '.th-sw button[aria-checked="true"]{outline-color:var(--sw)}'
           '.th-sw button:focus-visible{outline:3px solid var(--ink);outline-offset:1px}'
           '.th-sw svg{width:16px;height:16px;opacity:0}.th-sw button[aria-checked="true"] svg{opacity:1}'
           '#thBg{width:auto}'
           '@media (prefers-reduced-motion:reduce){.th-sw button{transition:none}}')
rep("\n</style>", "\n" + "\n".join(css) + "\n</style>")

# aplicar antes de desenhar
early = ('<script>(function(){try{var d=document.documentElement,t=localStorage.getItem("caderneta.theme"),a=localStorage.getItem("caderneta.accent"),b=localStorage.getItem("caderneta.dbg");'
         'if(t==="light"||t==="dark")d.setAttribute("data-theme",t);if(a&&a!=="azul")d.setAttribute("data-accent",a);if(b==="black")d.setAttribute("data-dbg","black")}catch(e){}})();</script>\n')
rep('<meta name="theme-color" content="#2446c7">', '<meta name="theme-color" content="#edf0f6">\n' + early)

CHK = '<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
sw = "".join('<button type="button" role="radio" data-ac="%s" aria-label="%s" title="%s" style="--sw:%s" aria-checked="false">%s</button>' % (k, n, n, L[0], CHK) for k, n, L, _ in AC)
rows = ('\n        <div class="setrow"><span><b>Cor</b><small>Botões, gráficos e destaques.</small></span><div class="th-sw" id="thSw" role="radiogroup" aria-label="Cor do tema">' + sw + '</div></div>'
        '\n        <div class="setrow"><span><b>Fundo escuro</b><small>Preto puro poupa bateria nos ecrãs OLED (a maioria dos Android).</small></span><div class="segs" id="thBg" role="group" aria-label="Fundo do tema escuro"><button type="button" data-tbg="navy">Azul-noite</button><button type="button" data-tbg="black">Preto</button></div></div>')
rep('data-th="dark">Escuro</button></div></div>', 'data-th="dark">Escuro</button></div></div>' + rows)

js = r'''
/* temas: cor e fundo escuro (por aparelho) + barra do Android com a cor do fundo */
const ACCENTS=["azul","verde","violeta","laranja","rosa","grafite"];
function thMeta(){const m=document.querySelector('meta[name="theme-color"]');if(!m)return;requestAnimationFrame(()=>{const c=getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();if(c)m.setAttribute("content",c)})}
function setAccent(a,quiet){if(!ACCENTS.includes(a))a="azul";S.accent=a;const d=document.documentElement;if(a==="azul")d.removeAttribute("data-accent");else d.setAttribute("data-accent",a);
  document.querySelectorAll("#thSw [data-ac]").forEach(b=>b.setAttribute("aria-checked",String(b.dataset.ac===a)));
  try{localStorage.setItem("caderneta.accent",a)}catch(e){}thMeta();if(!quiet&&S.mode!=="loading")render()}
function setDarkBg(v,quiet){v=v==="black"?"black":"navy";const d=document.documentElement;if(v==="black")d.setAttribute("data-dbg","black");else d.removeAttribute("data-dbg");
  document.querySelectorAll("#thBg [data-tbg]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tbg===v)));
  try{localStorage.setItem("caderneta.dbg",v)}catch(e){}thMeta()}
document.addEventListener("click",e=>{const a=e.target.closest("#thSw [data-ac]");if(a){setAccent(a.dataset.ac);return}const g=e.target.closest("#thBg [data-tbg]");if(g)setDarkBg(g.dataset.tbg)});
$("#thSw").addEventListener("keydown",e=>{const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!k)return;e.preventDefault();const i=(ACCENTS.indexOf(S.accent)+k+ACCENTS.length)%ACCENTS.length;setAccent(ACCENTS[i]);$(`#thSw [data-ac="${ACCENTS[i]}"]`).focus()});
(()=>{let a="azul",b="navy";try{a=localStorage.getItem("caderneta.accent")||"azul";b=localStorage.getItem("caderneta.dbg")||"navy"}catch(e){}setAccent(a,true);setDarkBg(b,true)})();
'''
rep('  try{localStorage.setItem("caderneta.theme",t)}catch(e){}}', '  try{localStorage.setItem("caderneta.theme",t)}catch(e){}if(typeof thMeta==="function")thMeta()}')
rep('\nStore.init();', js + '\nStore.init();')
open(sys.argv[2], "w", encoding="utf8").write(src)
print("ok", len(src))
