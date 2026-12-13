# Temas

`tema_patch.py` (marcador `id="thSw"`) junta ao Automático/Claro/Escuro: 6 cores de destaque e fundo escuro azul-noite ou preto (OLED). Por aparelho, em `localStorage` (`caderneta.accent`, `caderneta.dbg`). Um script no `<head>` aplica o tema antes de desenhar e a `meta theme-color` (barra do Android) segue a cor do fundo.

Ordem dos patches a partir do `caderneta.html` com o extrato: `regras_patch.py` → `fire_patch.py` → `tema_patch.py`.
