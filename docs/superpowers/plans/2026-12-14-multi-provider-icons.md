# Multi-Provider Icons (Material | Font Awesome | Simple) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expandir o WETH Icon Studio para suportar três provedores de ícones (**Material | Font Awesome | Simple**) com vetores SVG embutidos nos catálogos gerados, renderização unificada via `Path2D` no canvas e exportação `SVG 50x50` / `PNG 128x128` e `512x512` sem depender de requisições de rede por ícone.

**Architecture:** `WETH_ICON` ganha suporte nativo a `icon_vector` (`viewBox` + `elements`/`d`) para desenhar via `Path2D` no `<canvas>` (preservando aspect ratio de *viewBoxes* não quadrados) e exportar `SVG` sem `fetch`, além de consultar `MATERIAL_VECTORS_DEFAULT` localmente antes de recorrer ao `fonts.gstatic.com`. O `scripts/sync_catalog.py` passa a gerar `js/fontawesome_catalog.js`, `js/simple_icons_catalog.js` e `js/material_vectors_default.js`, enquanto `index.html` e `css/style.css` adicionam o seletor de provedor na barra superior e adaptam categorias, famílias, grid SVG e atalho de cor oficial da marca.

**Tech Stack:** HTML5, CSS3 (Milligram + `css/style.css`), JavaScript ES6+ vanilla, Python 3 (stdlib apenas), `node:test` + `unittest`.

**Spec:** `docs/superpowers/specs/2026-12-13-multi-provider-icons-design.md`

## Global Constraints

- Zero frameworks, bundlers ou transpiladores (HTML/CSS/JS vanilla estático).
- Python 3 usando apenas biblioteca padrão (`urllib.request`, `zipfile`, `json`, `xml.etree.ElementTree`, etc.) em `scripts/sync_catalog.py`.
- SVG exportado sempre com `viewBox="0 0 50 50"`, ícone centralizado em 70% da moldura (`35x35` em `x="7.5" y="7.5"`), `rx` arredondado, gradiente e sombras WETH.
- PNG exportado em `128x128` (`icon.png`) e `512x512` (`icon_hi.png`).
- Todos os arquivos `js/*_catalog.js` e `js/material_vectors_default.js` são artefatos gerados via script Python, nunca editados manualmente.
- Manter 100% de compatibilidade retroativa para chamadas existentes de `WETH_ICON` (Material).

## Review Focus

- *ViewBox* não quadrado no Font Awesome (ex.: `0 0 576 512`, `0 0 640 512`): o ícone deve ser escalado proporcionalmente e centralizado dentro do quadrado de 70% da moldura sem distorção.
- Ícones multi-path ou com `fill-opacity` / `opacity` (ex.: Material Two Tone ou SVGs com múltiplos `<path>`): todos os `<path>` devem ser renderizados no canvas e no SVG final.
- Troca rápida de provedor (`Material` -> `Font Awesome` -> `Simple`): o `iconClass`, categorias, família selecionada e estado dos eixos variáveis devem atualizar sem erros quando o ícone anterior não existe no novo provedor.
- Catálogos ausentes ou ainda não carregados: a UI e `WETH_ICON` devem degradar de forma segura sem lançar exceções em `initCatalog()` ou `filterIcons()`.
- Cor oficial da marca no Simple Icons: aplicar a cor da marca deve atualizar tanto o `<input type="color">` quanto o `<input type="text">` hexadecimal e redesenhar o preview imediatamente.

---

### Task 1: Motor vetorial `WETH_ICON` (`Path2D` no canvas, `generateSVG` síncrono e lookup local Material)

**Files:**
- Modify: `js/weth_icon.js:21-112,240-295,433-542`
- Test: `tests/test_weth_icon.mjs`

**Interfaces:**
- Consumes: `globalThis.MATERIAL_VECTORS_DEFAULT` (objeto opcional `{ [iconName]: stringPathD }` com `viewBox="0 -960 960 960"`).
- Produces:
  - `new WETH_ICON({ icon_provider, icon_vector, ... })` onde `icon_vector` aceita `{ viewBox: string, elements: [{ tag, attrs }] }` ou `{ viewBox: string, d: string }`.
  - `WETH_ICON.getLocalMaterialVector(iconName, options)` retornando `{ viewBox, elements, d } | null`.
  - `WETH_ICON.computeVectorTransform(viewBox, boxX, boxY, boxSize)` retornando `{ scale, translateX, translateY }`.

- [ ] **Step 1: Write the failing tests in `tests/test_weth_icon.mjs`**

Adicionar testes cobrindo:
1. `computeVectorTransform('0 0 576 512', 30, 30, 140)` centraliza verticalmente e preserva proporção (`scale = 140 / 576`, `translateX = 30`, `translateY > 30`).
2. `generateSVG(50)` com `icon_vector: { viewBox: '0 0 24 24', d: 'M12 2L2 22h20z' }` gera SVG 50x50 com `preserveAspectRatio="xMidYMid meet"` sem chamar `fetch`.
3. `fetchVectorPath('home', { family: 'Material Symbols Outlined', weight: '300', fill: '0', grad: '0', opsz: '24' })` retorna vetor de `globalThis.MATERIAL_VECTORS_DEFAULT['home']` sem chamar `fetch`.
4. `_drawScene(ctx)` com `icon_vector` usa `Path2D` e `ctx.fill(...)` em vez de `ctx.fillText(...)`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/test_weth_icon.mjs`
Expected: FAIL with missing `computeVectorTransform` / `getLocalMaterialVector` / `icon_vector` handling.

- [ ] **Step 3: Implement vector rendering and local Material lookup in `js/weth_icon.js`**

- Normalizar `this.icon_provider = settings?.icon_provider || 'material'` e `this.icon_vector` (convertendo `{ viewBox, d }` para `{ viewBox: viewBox || '0 0 24 24', elements: [{ tag: 'path', attrs: { d } }], d }`).
- Implementar `static computeVectorTransform(viewBox, boxX, boxY, boxSize)` parseando `minX minY vbW vbH`, calculando `scale = Math.min(boxSize / vbW, boxSize / vbH)` e centralizando o retângulo escalado dentro de `(boxX, boxY, boxSize, boxSize)`.
- Implementar `_setVector(ctx)` usando `computeVectorTransform` + `Path2D` (com fallback seguro se `Path2D` não existir em ambiente mockado) e chamá-lo em `_drawScene` quando `this.icon_vector` estiver presente, mantendo `_setText` para fontes.
- Implementar `static getLocalMaterialVector(iconName, opts)` consultando `globalThis.MATERIAL_VECTORS_DEFAULT` quando `family === 'Material Symbols Outlined'`, `weight === '300'`, `fill === '0'`, `grad === '0'`, `opsz === '24'`.
- Atualizar `fetchVectorPath` para retornar `getLocalMaterialVector` antes do loop de `fetch`, e atualizar `generateSVG(size)` para usar `this.icon_vector` diretamente quando definido, incluindo `preserveAspectRatio="xMidYMid meet"` no `<svg>` interno.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/test_weth_icon.mjs`
Expected: PASS (all existing + 4 new tests).

- [ ] **Step 5: Commit**

```bash
git add js/weth_icon.js tests/test_weth_icon.mjs
git commit -m "feat: add Path2D vector rendering and local Material lookup to WETH_ICON"
```

---

### Task 2: Pipeline de sincronização multi-provedor em `scripts/sync_catalog.py`

**Files:**
- Modify: `scripts/sync_catalog.py:1-306`
- Test: `tests/test_sync_catalog.py`

**Interfaces:**
- Consumes: arquivos baixados via `urllib.request` (GitHub zip archives oficiais de `FortAwesome/Font-Awesome`, `simple-icons/simple-icons`, e `google/material-design-icons` ou `@material-symbols/svg-300` para vetores padrão Material).
- Produces:
  - `build_fontawesome_catalog(icons_meta: dict, svg_map: dict, categories_map: dict | None = None) -> dict` retornando `{ families, categories, icons }`.
  - `build_simple_icons_catalog(icons_list: list, svg_map: dict) -> dict` retornando `{ families, categories, icons }`.
  - `extract_svg_vector(svg_text: str) -> tuple[str, str] | None` retornando `(viewBox, combined_or_first_path_d)`.
  - CLI `python3 scripts/sync_catalog.py --provider [material|fontawesome|simple|all]` (default `all`).

- [ ] **Step 1: Write the failing tests in `tests/test_sync_catalog.py`**

Adicionar testes unitários puros (sem rede):
1. `test_extract_svg_vector_parses_viewbox_and_path`: extrai `("0 0 576 512", "M10 10...")` de um SVG do Font Awesome.
2. `test_build_fontawesome_catalog_filters_free_styles_only`: ignora estilos `duotone`/`light`/`thin` (Pro), mantém apenas `solid` (bit 1), `regular` (bit 2), `brands` (bit 4) com vetores em `v: { "1": [vb, d], ... }`.
3. `test_build_simple_icons_catalog_includes_hex_and_path`: gera `{ families: [...], categories: {"brands": "Marcas"}, icons: [{ n, l, c: "brands", f: 1, t, hex, d }] }`.
4. `test_build_material_default_vectors_extracts_paths`: gera `{ "home": "M10 20..." }` a partir de um mapa de SVGs Material Symbols Outlined `wght300`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `python3 -m unittest tests/test_sync_catalog.py -v`
Expected: FAIL with `ImportError` / missing functions.

- [ ] **Step 3: Implement multi-provider builders and CLI in `scripts/sync_catalog.py`**

- Implementar `extract_svg_vector(svg_text: str)` usando `xml.etree.ElementTree` (extraindo `viewBox` e `d` dos `<path>`).
- Implementar `build_fontawesome_catalog(icons_meta, svg_map, categories_map=None)` mapeando estilos `solid` (bit 1), `regular` (bit 2), `brands` (bit 4) e categorias PT-BR (`ui`, `brands`, `business`, `communication`, `media`, `files`, `security`, `arrows`, `other`).
- Implementar `build_simple_icons_catalog(icons_list, svg_map)` gerando slug, label (`title`), `hex` (uppercase sem `#`), `t` (slug + título normalizado) e `d`.
- Implementar `sync_fontawesome(workspace_root)`, `sync_simple_icons(workspace_root)` e `sync_material(workspace_root)` (que além de `js/material_icons_catalog.js` gera `js/material_vectors_default.js` com `const MATERIAL_VECTORS_DEFAULT = ...;`), mantendo `argparse` com `--provider` (`material`, `fontawesome`, `simple`, `all`, default `all`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `python3 -m unittest tests/test_sync_catalog.py -v`
Expected: PASS (all existing + 4 new tests).

- [ ] **Step 5: Commit**

```bash
git add scripts/sync_catalog.py tests/test_sync_catalog.py
git commit -m "feat: support Font Awesome, Simple Icons, and Material local vectors in sync_catalog"
```

---

### Task 3: Sincronizar e validar os catálogos reais (`js/*_catalog.js` e `js/material_vectors_default.js`)

**Files:**
- Generate: `js/fontawesome_catalog.js`
- Generate: `js/simple_icons_catalog.js`
- Generate: `js/material_vectors_default.js`
- Verify: `js/material_icons_catalog.js`

**Interfaces:**
- Consumes: `scripts/sync_catalog.py --provider all`.
- Produces:
  - `FONTAWESOME_CATALOG` em `js/fontawesome_catalog.js`
  - `SIMPLE_ICONS_CATALOG` em `js/simple_icons_catalog.js`
  - `MATERIAL_VECTORS_DEFAULT` em `js/material_vectors_default.js`

- [ ] **Step 1: Run `scripts/sync_catalog.py --provider all`**

Run: `python3 scripts/sync_catalog.py --provider all`
Expected: Exit code 0, imprime contagem de ícones de Material, Font Awesome Free (~2.000+) e Simple Icons (~3.000+) e tamanho dos arquivos gerados.

- [ ] **Step 2: Validate generated JS files with Node**

Run: `node -e "const fs = require('fs'); for (const f of ['js/material_icons_catalog.js', 'js/material_vectors_default.js', 'js/fontawesome_catalog.js', 'js/simple_icons_catalog.js']) { new Function(fs.readFileSync(f, 'utf8')); console.log('OK', f); }"`
Expected: `OK` para todos os 4 arquivos.

- [ ] **Step 3: Commit generated catalogs**

```bash
git add js/material_icons_catalog.js js/material_vectors_default.js js/fontawesome_catalog.js js/simple_icons_catalog.js
git commit -m "chore: sync Font Awesome Free, Simple Icons, and Material vector catalogs"
```

---

### Task 4: Interface Multi-Provedor (`Material | Font Awesome | Simple`) em `index.html` e `css/style.css`

**Files:**
- Modify: `index.html:21-635`
- Modify: `css/style.css`
- Test: `tests/test_ui_integration.mjs`

**Interfaces:**
- Consumes: `MATERIAL_ICONS_CATALOG`, `MATERIAL_VECTORS_DEFAULT`, `FONTAWESOME_CATALOG`, `SIMPLE_ICONS_CATALOG`, `WETH_ICON`.
- Produces:
  - `setProvider(providerId)` (`'material' | 'fontawesome' | 'simple'`)
  - `applyBrandColor(target)` (`'bg' | 'font'`) para Simple Icons
  - Topbar menu `.provider-tabs` com botões `[data-provider="material"]`, `[data-provider="fontawesome"]`, `[data-provider="simple"]`.

- [ ] **Step 1: Write the failing UI integration tests in `tests/test_ui_integration.mjs`**

Adicionar testes cobrindo:
1. `index.html` inclui os scripts dos catálogos (`material_vectors_default.js`, `fontawesome_catalog.js`, `simple_icons_catalog.js`) e os 3 botões de menu (`Material`, `Font Awesome`, `Simple`).
2. `setProvider('fontawesome')` atualiza `#iconFontFamily` para famílias Font Awesome (`Font Awesome Solid`, `Font Awesome Regular`, `Font Awesome Brands`), desabilita `#variableAxesControls` e filtra ícones de `FONTAWESOME_CATALOG`.
3. `setProvider('simple')` carrega `SIMPLE_ICONS_CATALOG`, renderiza cards com `<svg class="icon-card-svg"` no `#catalogGrid` e exibe o atalho de cor da marca quando `hex` está presente.
4. `getCurrentIconInstance()` em `fontawesome` e `simple` repassa `icon_provider` e `icon_vector` corretos para `WETH_ICON`, e `applyBrandColor('bg')` atualiza `#iconBackgroundColor` e `#iconBackgroundColorText`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/test_ui_integration.mjs`
Expected: FAIL with missing `setProvider` / provider tabs.

- [ ] **Step 3: Implement multi-provider UI in `index.html` and `css/style.css`**

- Em `index.html`:
  - Incluir `<script defer src="js/material_vectors_default.js"></script>`, `<script defer src="js/fontawesome_catalog.js"></script>`, `<script defer src="js/simple_icons_catalog.js"></script>`.
  - Adicionar na `.studio-topbar` o grupo `.provider-tabs` com os 3 botões: `Material`, `Font Awesome`, `Simple` (`onclick="setProvider('...')"`).
  - Atualizar `setProvider(provider)` para:
    - Atualizar classe `active` nas abas e link externo (`Google Fonts`, `Font Awesome`, `Simple Icons`).
    - Reconstruir `<select id="iconFontFamily">` com as famílias do provedor ativo.
    - Reconstruir `#catalogCategories` a partir das categorias do catálogo ativo.
    - Selecionar um ícone padrão válido do provedor (`person` para Material, primeiro ícone/ex. `house` para FA, `github` para Simple) se o ícone atual não existir no novo provedor.
    - Chamar `syncVariableAxesState()`, `updateGridTypography()`, `filterIcons()` e `generate()`.
  - Atualizar `renderChunk()` para renderizar `<svg class="icon-card-svg" viewBox="...">` nos cards de `fontawesome` e `simple`, mantendo `<span class="icon-card-glyph">` no `material`.
  - Atualizar `getCurrentIconInstance()` para resolver `icon_vector` do catálogo ativo (`FONTAWESOME_CATALOG` por bit da família ou `SIMPLE_ICONS_CATALOG` com `viewBox: "0 0 24 24"`) e passar `icon_provider` + `icon_vector` ao `WETH_ICON`.
  - Adicionar no inspector o bloco `#brandColorHint` (visível apenas quando o ícone Simple Icons selecionado possui `hex`) com botões para aplicar a cor oficial da marca no Fundo ou no Ícone (`applyBrandColor('bg' | 'font')`).
- Em `css/style.css`:
  - Estilizar `.provider-tabs`, `.provider-tab`, `.provider-tab.active`, `.icon-card-svg` (tamanho consistente com `.icon-card-glyph`, `fill: currentColor`) e `#brandColorHint`.

- [ ] **Step 4: Run full test suite**

Run: `python3 -m unittest tests/test_sync_catalog.py && node --test tests/test_weth_icon.mjs tests/test_ui_integration.mjs`
Expected: ALL PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html css/style.css tests/test_ui_integration.mjs
git commit -m "feat: add Material, Font Awesome, and Simple Icons multi-provider UI"
```

