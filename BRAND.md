# Guia de marca

O EZ Downloader é uma **locadora de fitas**: cada download é uma fita VHS na prateleira. A metáfora dá personalidade ao produto, mas nunca atrapalha a compreensão. Este guia vale para o app, o site, o README, o banner e qualquer texto novo. A direção visual completa está no [`DESIGN.md`](DESIGN.md) e o produto no [`PRODUCT.md`](PRODUCT.md).

## Frase central

> **Cole o link. A fita sai pronta.**
>
> YouTube, TikTok, Instagram e mais de 1000 sites. Sem anúncio, sem cadastro, sem instalar mais nada.

Use essas duas frases como cabeçalho do site, do README e do banner. Não reescreva a cada superfície.

## Tom de voz

- Direto, em português do Brasil, frases curtas.
- Fala com a pessoa no imperativo: "cole", "escolha", "baixe".
- Sem adjetivos vazios (veja a lista de expressões banidas abaixo). Se uma frase funciona sem o adjetivo, tire o adjetivo.
- Sem emojis de seção em títulos de documentação.

## Vocabulário da locadora

Use nos títulos, legendas e visuais: **fita**, **prateleira**, **carimbo**, **locação**.

Nas instruções, use palavras comuns: "cole o link", "escolha MP4 ou MP3", "clique em Baixar". A metáfora enfeita; o passo a passo é literal.

## Fatos permitidos

Só afirme o que é verdade e está no repositório:

- Funciona com YouTube, TikTok, Instagram e mais de 1000 sites.
- yt-dlp e ffmpeg já vêm embutidos.
- Código aberto, licença MIT, gratuito.
- Windows, macOS e Linux.
- Sem anúncio e sem cadastro.

Não invente número de downloads, depoimento, avaliação ou métrica.

## Expressões banidas

Verificadas automaticamente por `npm run check:brand-copy` no README, no site e no banner, sem diferenciar maiúsculas nem acentos:

- moderna / moderno
- bonita / bonito
- bonita
- sem complicação / sem complicações
- 3 passos

## Cores e fonte

Valores de `src/styles/tokens.css`, que é a fonte da verdade (o `DESIGN.md` ainda lista superfícies mais quentes que as do app):

| Papel | Cor |
| :--- | :--- |
| Carcaça (fundo) | `#0b0b0e` |
| Superfície e borda | base `#14141a` e `#2e2e38`, misturadas com 4% e 10% da cor do tema |
| Texto | `#f1ede4` (secundário `#bab6ab`) |
| Creme (lombada da fita) | `#f4efe3` |
| Adesivo azul | `#2b5cf0` |
| Brasa (única cor de ação) | `#f97316` |

Fonte: Archivo (pesos 700 e 800 em títulos). Os cinco temas do app (Brasa, Azul, Verde, Violeta e Rosa) trocam só a cor de ação.

## Ícone

Fita VHS de frente, adesivo azul, seta de download Brasa entrando pelo topo. Duas versões: a completa e a simplificada, com menos detalhe e traço mais grosso. Só o `icon.ico` do Windows usa a simplificada (16, 24 e 32 px) e a completa de 48 px para cima; os PNGs e o `.icns` usam a completa. Os arquivos-fonte ficam em `src-tauri/icons/source/`.

Para regenerar: rode `npx tauri icon` com cada SVG em pastas temporárias, copie `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.icns` e `icon.png` da pasta do ícone completo e monte o `icon.ico` com `python -I -X utf8 scripts/build-icon-ico.py` (precisa do Pillow). O banner sai de `scripts/render-banner.ps1`, que precisa do Edge.
