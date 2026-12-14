# Design Spec: Multi-Provider Icons (Material | Font Awesome | Simple)

**Date:** 2026-12-13  
**Project:** `weth_icons` (WETH Icon Studio)  
**Status:** Draft (Pending Approval)

---

## 1. Intent & Why

O **WETH Icon Studio** atualmente suporta apenas ícones do Google Material (Material Symbols e Material Icons), o que deixa de fora logotipos de marcas/tecnologias e conjuntos amplamente usados como o **Font Awesome Free**.

A necessidade é expandir o estúdio para suportar **três provedores** organizados em menus distintos (**Material | Font Awesome | Simple**), permitindo buscar, visualizar e exportar qualquer ícone no padrão visual WETH (`SVG 50x50` e `PNG 128x128` / `512x512`).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Adicionar menu de seleção de provedor na barra superior: **Material** | **Font Awesome** | **Simple**.
- Integrar **Font Awesome Free** (`solid`, `regular`, `brands`) a partir do repositório oficial (`FortAwesome/Font-Awesome`).
- Integrar **Simple Icons** (`simpleicons.org`) com logotipos de marcas e suas cores oficiais (`hex`).
- Manter o padrão de exportação WETH (`SVG 50x50` com cantos arredondados, gradiente overlay e sombra interna; `PNG 128x128` e `512x512`).
- Adotar a **Abordagem A** (vetores SVG embutidos nos catálogos gerados para Font Awesome e Simple Icons; Material preserva seu catálogo e cache atual).
- Manter a suíte de testes automatizados (`tests/test_sync_catalog.py`, `tests/test_weth_icon.mjs`, `tests/test_ui_integration.mjs`) verde e ampliada para cobrir os novos provedores.

### Non-Goals
- Introduzir frameworks, bundlers ou transpiladores (React, Vite, Tailwind, etc.).
- Suportar ícones pagos/Pro do Font Awesome.
- Editar manualmente os arquivos de catálogo gerados (`js/*_catalog.js`).
- Embutir vetores de todas as 8 famílias e todas as combinações de eixos variáveis do Material no JS (inviável em tamanho). **Material** embutirá os vetores padrão (`Material Symbols Outlined`, `wght=300`, `opsz=24`) localmente para exportação sem rede, mantendo fallback para `fonts.gstatic.com` apenas quando o usuário alterar família clássica ou eixos variáveis.

### Anti-Goals
- Depender de requisições HTTP por ícone para renderizar a grade do Simple Icons ou Font Awesome (causaria lentidão e falhas por rate-limit/CORS).
- Quebrar a compatibilidade retroativa da classe `WETH_ICON` para chamadas existentes do provedor Material.

---

## 3. Constraints

- **Stack:** HTML5, CSS3 (Milligram + `css/style.css`), JavaScript ES6+ vanilla, Python 3 (stdlib apenas, sem dependências externas no `sync_catalog.py`).
- **Padrão Visual WETH:**
  - `SVG` exportado sempre com `viewBox="0 0 50 50"` e ícone centralizado ocupando 70% da moldura (`35x35` em `x="7.5" y="7.5"`).
  - `PNG` exportado em `128x128` (padrão) e `512x512` (Hi-Res).
- **Governança de Catálogo:** Todos os `js/*_catalog.js` são artefatos gerados por script Python (`scripts/sync_catalog.py` ou submódulos/flags), nunca editados à mão.

---

## 4. Approaches Considered

### Abordagem A — Vetores SVG embutidos nos catálogos gerados (Escolhida)
- **Descrição:** Scripts Python sincronizam os metadados e extraem `viewBox` + `path` (`d`) oficiais de **Font Awesome Free** e **Simple Icons**, gerando `js/fontawesome_catalog.js` e `js/simple_icons_catalog.js`. No navegador, a grade renderiza `<svg>` inline e a classe `WETH_ICON` desenha o vetor no `<canvas>` via `Path2D` (síncrono) e gera o SVG final diretamente do vetor embutido.
- **Trade-offs:** Aumenta os assets estáticos em ~1–1.5 MB no total (mitigável com carregamento sob demanda ou `defer`), mas garante renderização instantânea na grade e exportação 100% offline/confiável.

### Abordagem B — Webfont (FA) + Fetch dinâmico via CDN (Descartada)
- **Descrição:** Catálogos guardam apenas nomes/tags; grade FA usa CSS CDN e Simple Icons/exportação fazem `fetch()` na jsDelivr por ícone.
- **Trade-offs:** Arquivos menores, porém depende de rede/CDN a cada clique/exportação e dispara centenas de requests na grade do Simple Icons.

**Decisão do Usuário:** Abordagem A selecionada.

---

## 5. Architecture & Detailed Design

### 5.1. Pipeline de Sincronização (`scripts/sync_catalog.py`)
Manter compatibilidade com a execução atual de `sync_catalog.py` (Material) e adicionar suporte aos novos provedores (via flags `--provider material|fontawesome|simple|all`, sendo `all` ou `material` configurável, mantendo funções puras testáveis):

1. **Material (`js/material_icons_catalog.js`):** Inalterado em estrutura (`MATERIAL_ICONS_CATALOG`).
2. **Font Awesome Free (`js/fontawesome_catalog.js`):**
   - Fonte oficial: `FortAwesome/Font-Awesome` (branch `6.x` ou `7.x` tag estável via GitHub tarball/API ou `metadata/icons.json` + `svgs/{solid,regular,brands}/*.svg` — preferencialmente baixando o archive zip oficial da release estável em memória com `zipfile` + `urllib.request`, evitando milhares de requests HTTP individuais).
   - Estrutura `FONTAWESOME_CATALOG`:
     - `families`: `[{ id: "fa-solid", name: "Font Awesome Solid", bit: 1 }, { id: "fa-regular", name: "Font Awesome Regular", bit: 2 }, { id: "fa-brands", name: "Font Awesome Brands", bit: 4 }]`
     - `categories`: categorias em PT-BR (ex.: `all`, `brands` / `Marcas`, `ui` / `Interface`, `business` / `Negócios`, `communication` / `Comunicação`, `media` / `Mídia`, `arrows` / `Setas`, `files` / `Arquivos`, `security` / `Segurança`, `other` / `Outros`, derivadas de `metadata/categories.yml` ou heurística/tags).
     - `icons`: array compacto `[{ n: "house", l: "House", c: "ui", f: 1, t: "home casa...", v: { "1": ["0 0 576 512", "M575.8..."], "2": [...] } }]` (onde `v` mapeia o bit da família para `[viewBox, pathD]`).
3. **Simple Icons (`js/simple_icons_catalog.js`):**
   - Fonte oficial: `simple-icons/simple-icons` (archive zip da release estável ou `_data/simple-icons.json` + `icons/*.svg`, extraindo `title`, `slug`, `hex`, e o `d` do `<path>` no `viewBox="0 0 24 24"`).
   - Estrutura `SIMPLE_ICONS_CATALOG`:
     - `families`: `[{ id: "simple-icons", name: "Simple Icons", bit: 1 }]`
     - `categories`: `{"brands": "Marcas"}` (ou subgrupos simples por inicial/populares + `"Todas"`).
     - `icons`: `[{ n: "github", l: "GitHub", c: "brands", f: 1, t: "github git codigo", hex: "181717", d: "M12 .297..." }]` (como todos os Simple Icons usam `viewBox="0 0 24 24"`, não precisa repetir `viewBox` por item).

### 5.2. Motor de Renderização (`js/weth_icon.js`)
Estender `WETH_ICON` sem quebrar a API existente:
- Novos campos opcionais em `settings`:
  - `icon_provider`: `"material"` (default) | `"fontawesome"` | `"simple"`
  - `icon_vector`: `{ viewBox: "0 0 24 24", elements: [{ tag: "path", attrs: { d: "..." } }] }` (ou `path_d` + `view_box` normalizados internamente).
- **Renderização no `<canvas>` (`_setText` / `_setVector`):**
  - Se `this.icon_vector` estiver presente (Font Awesome / Simple Icons), o canvas calcula a escala proporcional para encaixar o `viewBox` dentro da área de 70% da moldura (`140px` em `icon_width = 200`, centralizado em `(200 - targetSize)/2`, preservando aspect ratio para viewBoxes não-quadrados como `0 0 576 512` ou `0 0 640 512` do Font Awesome!), aplica `ctx.save()`, `ctx.translate(...)`, `ctx.scale(...)`, preenche com `new Path2D(d)` e `ctx.fillStyle = this.font_color`, e `ctx.restore()`.
  - Caso contrário, mantém o fluxo atual de fonte (`_setText`).
- **Exportação SVG (`generateSVG(size = 50)`):**
  - Se `this.icon_vector` estiver presente, usa diretamente `this.icon_vector` (sem `fetchVectorPath`) com `preserveAspectRatio="xMidYMid meet"` dentro do `<svg x="${offset}" y="${offset}" width="${iconSize}" height="${iconSize}" viewBox="${iconVector.viewBox}">`.
  - Para Material, mantém `WETH_ICON.fetchVectorPath(...)`.

### 5.3. Interface do Estúdio (`index.html` & `css/style.css`)
- **Topbar (`Material | Font Awesome | Simple`):**
  - Adicionar grupo de abas/botões segmentados na `.studio-topbar` para alternar o provedor ativo (`material`, `fontawesome`, `simple`).
  - Atualizar link externo da topbar/inspector dinamicamente (`fonts.google.com/icons`, `fontawesome.com/search?ic=free-collection`, `simpleicons.org`).
- **Sidebar & Grid:**
  - Ao trocar de provedor:
    - Recarrega a lista de categorias da sidebar para o provedor ativo.
    - Atualiza o `<select id="iconFontFamily">` com as famílias do provedor ativo (Material: 8 famílias; Font Awesome: Solid / Regular / Brands; Simple: Simple Icons).
    - Desabilita/oculta os controles de eixos variáveis (`FILL`, `wght`, `GRAD`, `opsz`) quando o provedor não for Material Symbols variável.
    - No grid, cards de `fontawesome` e `simple` renderizam `<svg class="icon-card-svg" viewBox="...">` inline usando o `path` embutido no catálogo (alinhado ao mesmo tamanho visual dos glifos Material).
- **Cor Oficial da Marca (Simple Icons):**
  - Quando um ícone Simple Icons possui `hex`, exibir um controle discreto no inspector (ex.: botão/chip `"Usar cor da marca (#HEX)"` para aplicar no fundo ou no ícone) sem alterar a cor escolhida automaticamente caso o usuário já tenha customizado.

---

## 6. What's Left to the Builder

- Detalhes de estilização CSS das abas `Material | Font Awesome | Simple` na `.studio-topbar` seguindo a paleta e espaçamentos atuais de `css/style.css`.
- Carregamento eficiente dos novos catálogos (`<script defer>` ou carregamento sob demanda ao clicar em Font Awesome / Simple).
- Mapeamento de categorias do Font Awesome para rótulos PT-BR concisos.
- Expansão dos testes em `tests/test_sync_catalog.py`, `tests/test_weth_icon.mjs` e `tests/test_ui_integration.mjs`.

