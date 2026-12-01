# Google Fonts All Icon Families (Material Symbols + Material Icons) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand WETH Icon Studio to support all 8 Google Fonts icon families (3 variable Material Symbols families with `FILL`, `wght`, `GRAD`, `opsz` axes + 5 classic Material Icons families including Two Tone) across catalog sync, Canvas/PNG/SVG rendering, and Studio UI.

**Architecture:**
1. `scripts/sync_catalog.py` fetches all icons from the Google Fonts metadata API and encodes per-icon family availability as an 8-bit bitmask (`f`) in `js/material_icons_catalog.js` alongside a top-level `families` metadata list.
2. `js/weth_icon.js` (`WETH_ICON`) manages family metadata (`WETH_ICON.FAMILIES`), variable axis state (`font_weight`, `icon_fill`, `icon_grad`, `icon_opsz`), Canvas 2D rendering with DOM-attached `fontVariationSettings` for both preview and `exportPNG()`, and multi-path SVG fetching/composition (`fetchVectorPath` / `generateSVG`) preserving `opacity`/`fill-opacity` for Two Tone.
3. `index.html` and `css/style.css` load all 8 Google Fonts, provide family & variable-axis controls in the Inspector (disabling variable axes for classic families), filter the catalog by family bitmask, and update grid cards in O(1) via CSS custom properties.

**Tech Stack:** Vanilla HTML5, CSS3 (+ Milligram CSS), JavaScript ES6+ (no bundler/framework), Python 3 (`urllib.request`, `unittest`), Node.js (`node --test`).

## Global Constraints

- **No frameworks or bundlers** (no React, Tailwind, Vite, `shadcn`) per `AGENTS.md`.
- **`js/material_icons_catalog.js` is a generated artifact** produced exclusively by `scripts/sync_catalog.py` (never edit manually).
- **Zero bind on `0.0.0.0`** if running a local preview server; use `127.0.0.1` only.
- **Backward compatibility:** Default `WETH_ICON` settings remain `font_family: "Material Symbols Outlined"`, `font_weight: "300"`, `icon_fill: "0"`, `icon_grad: "0"`, `icon_opsz: "24"`, `icon_width: "200"`, `font_size: "140"`.

## Review Focus

- **Classic `Material Icons Two Tone` multi-path & `fill="none"` bounding rects:** Classic SVGs often include `<path d="M0 0h24v24H0V0z" fill="none"/>` alongside `<path opacity=".3" .../>` and `<path .../>`. `fetchVectorPath` must strip/preserve `fill="none"` elements so they are never painted solid, while preserving `opacity` / `fill-opacity` on secondary paths.
- **Detached `<canvas>` ignores `fontVariationSettings`:** `exportPNG()` creates an offscreen `<canvas>` and `_draw()` previously called `_drawScene()` before `appendChild()`. Both preview and `exportPNG()` must attach the canvas to the DOM (hidden offscreen for `exportPNG`) before `fillText()` so Chromium/Firefox compute `fontVariationSettings`.
- **Classic families with variable axes set:** Passing `font_weight: "300"` or `fontVariationSettings` to classic `Material Icons*` (which only ship weight `400`) causes faux-bold/rendering glitches. `WETH_ICON` must force `400` and `fontVariationSettings = "normal"` whenever `isVariable === false`.
- **Icons missing in `Material Symbols Outlined` codepoints vs metadata:** Some icons exist only in classic `Material Icons*` or only in `Material Symbols*`. `sync_catalog.py` must include all icons supported in at least 1 of the 8 families and assign accurate bitmask `f` values.
- **Network verification note:** Live `fonts.google.com` / `fonts.gstatic.com` HTTP responses were not probed during planning due to sandbox command permissions; Task 1 Step 1 and Task 2 Step 1 include explicit live-API sanity checks for the implementer to confirm exact `gstatic` URL paths and metadata fields.

---

## Family Registry & Bitmask Contract (Shared Across All Tasks)

| Bit | Mask | Family Name (`name`) | Type | `gstatic` Slug (`slug`) | CSS2 Query |
|---:|---:|---|---|---|---|
| 0 | `1` | `Material Symbols Outlined` | Variable | `materialsymbolsoutlined` | `Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200` |
| 1 | `2` | `Material Symbols Rounded` | Variable | `materialsymbolsrounded` | `Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200` |
| 2 | `4` | `Material Symbols Sharp` | Variable | `materialsymbolssharp` | `Material+Symbols+Sharp:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200` |
| 3 | `8` | `Material Icons` | Classic | `materialicons` | `Material+Icons` |
| 4 | `16` | `Material Icons Outlined` | Classic | `materialiconsoutlined` | `Material+Icons+Outlined` |
| 5 | `32` | `Material Icons Round` | Classic | `materialiconsround` | `Material+Icons+Round` |
| 6 | `64` | `Material Icons Sharp` | Classic | `materialiconssharp` | `Material+Icons+Sharp` |
| 7 | `128` | `Material Icons Two Tone` | Classic | `materialiconstwotone` | `Material+Icons+Two+Tone` |

---

### Task 1: Catalog Sync & Family Bitmask (`scripts/sync_catalog.py`)

**Files:**
- Modify: `scripts/sync_catalog.py`
- Regenerate: `js/material_icons_catalog.js`
- Create: `tests/test_sync_catalog.py`

**Interfaces:**
- Consumes: Google Fonts metadata JSON (`icons[]` with `name`, `categories`, `tags`, `unsupported_families`) + `MaterialSymbolsOutlined` codepoints.
- Produces:
  - `FAMILIES` constant list (8 family dicts with `id`, `name`, `bit`, `variable`) in `scripts/sync_catalog.py`
  - `compute_family_mask(unsupported_families: list[str]) -> int`
  - `build_catalog(all_meta_icons: list[dict], code_icons: list[str]) -> dict` returning `{"families": [...], "categories": {...}, "icons": [{"n": str, "c": str, "t": str, "f": int}, ...]}`
  - Generated `js/material_icons_catalog.js` exporting `const MATERIAL_ICONS_CATALOG = ...;`

- [ ] **Step 1: Verify live Google Fonts metadata structure**

Run:
```bash
python3 -c '
import json, urllib.request
raw = urllib.request.urlopen("https://fonts.google.com/metadata/icons?key=material_symbols&incomplete=true").read().decode("utf-8")
data = json.loads(raw[raw.find("{"):])
print("families:", data.get("families"))
print("total icons:", len(data.get("icons", [])))
print("sample:", data["icons"][0])
'
```
Expected: Lists all 8 family names in `data["families"]` matching the Family Registry table above (if any family string differs, update `FAMILIES[i]["name"]` before proceeding).

- [ ] **Step 2: Write failing unit tests for bitmask & catalog builder**

Create `tests/test_sync_catalog.py`:
```python
import unittest
from scripts.sync_catalog import compute_family_mask, build_catalog, FAMILIES

class TestSyncCatalog(unittest.TestCase):
    def test_families_count_and_bits(self):
        self.assertEqual(len(FAMILIES), 8)
        self.assertEqual([f["bit"] for f in FAMILIES], [1, 2, 4, 8, 16, 32, 64, 128])

    def test_compute_family_mask_all_supported(self):
        self.assertEqual(compute_family_mask([]), 255)

    def test_compute_family_mask_excludes_unsupported(self):
        mask = compute_family_mask(["Material Icons Two Tone", "Material Symbols Sharp"])
        self.assertEqual(mask, 255 - 128 - 4)

    def test_build_catalog_includes_classic_only_and_codepoints_fallback(self):
        meta = [
            {
                "name": "home",
                "categories": ["Home"],
                "tags": ["house"],
                "unsupported_families": []
            },
            {
                "name": "legacy_only",
                "categories": ["Actions"],
                "tags": [],
                "unsupported_families": [
                    "Material Symbols Outlined",
                    "Material Symbols Rounded",
                    "Material Symbols Sharp"
                ]
            },
            {
                "name": "no_family_at_all",
                "categories": ["Actions"],
                "tags": [],
                "unsupported_families": [f["name"] for f in FAMILIES]
            }
        ]
        catalog = build_catalog(meta, ["home", "codepoint_extra"])
        by_name = {i["n"]: i for i in catalog["icons"]}
        self.assertIn("home", by_name)
        self.assertEqual(by_name["home"]["f"], 255)
        self.assertIn("legacy_only", by_name)
        self.assertEqual(by_name["legacy_only"]["f"], 248)
        self.assertNotIn("no_family_at_all", by_name)
        self.assertIn("codepoint_extra", by_name)
        self.assertEqual(by_name["codepoint_extra"]["f"], 1)

if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 3: Run test to verify it fails**

Run: `python3 -m unittest tests/test_sync_catalog.py -v`
Expected: `ImportError: cannot import name 'compute_family_mask' from 'scripts.sync_catalog'`

- [ ] **Step 4: Implement `FAMILIES`, `compute_family_mask`, `build_catalog`, and update `main()` in `scripts/sync_catalog.py`**

- Define `FAMILIES` matching the Family Registry table (`bit`: `1, 2, 4, 8, 16, 32, 64, 128`, `variable`: `True` for Symbols, `False` for Classic).
- Implement `compute_family_mask(unsupported_families: list) -> int`: sum `f["bit"]` for each `f` in `FAMILIES` where `f["name"] not in unsupported_families`.
- Implement `build_catalog(all_meta_icons: list, code_icons: list) -> dict`:
  - Process every icon in `all_meta_icons` with `mask > 0` (regardless of whether it supports `Material Symbols Outlined` or only classic `Material Icons*`), storing `{"n": name, "c": cat_code, "t": tags, "f": mask}`.
  - For `name` in `code_icons` not already in `processed`, add with `c = "ui"`, `t = clean_tags(name, [])`, `f = 1` (supports `Material Symbols Outlined`).
  - Return `{"families": FAMILIES, "categories": CATEGORIES, "icons": sorted_icons}`.
- Update `main()` to call `build_catalog(all_meta_icons, code_icons)` and log per-family counts.

- [ ] **Step 5: Run unit tests & regenerate catalog**

Run:
```bash
python3 -m unittest tests/test_sync_catalog.py -v
python3 scripts/sync_catalog.py
```
Expected: All 4 unit tests PASS; `js/material_icons_catalog.js` regenerated with `"families"` key and `"f"` bitmask on every icon.

- [ ] **Step 6: Commit**

```bash
git add scripts/sync_catalog.py tests/test_sync_catalog.py js/material_icons_catalog.js
git commit -m "feat(catalog): add 8-family bitmask support to sync_catalog"
```

---

### Task 2: `WETH_ICON` Engine — 8 Families, Variable Axes, Canvas & Multi-Path SVG (`js/weth_icon.js`)

**Files:**
- Modify: `js/weth_icon.js`
- Create: `tests/test_weth_icon.mjs`

**Interfaces:**
- Consumes: `settings` object passed to `new WETH_ICON(settings)`
- Produces:
  - `WETH_ICON.FAMILIES` (static array/map of the 8 families with `name`, `bit`, `slug`, `variable`)
  - `WETH_ICON.getFamilyConfig(familyName)` -> family config object (defaults to `Material Symbols Outlined`)
  - `WETH_ICON.buildVariationSettings({ fill, weight, grad, opsz })` -> string (e.g. `"'FILL' 1, 'wght' 300, 'GRAD' 0, 'opsz' 24"`)
  - `WETH_ICON.buildGstaticUrls(iconName, familyName, options)` -> ordered `string[]` of `fonts.gstatic.com` SVG URLs
  - `WETH_ICON.parseSvgVector(svgText)` -> `{ viewBox: string, elements: Array<{ tag: string, attrs: Record<string, string> }> } | null`
  - `WETH_ICON.fetchVectorPath(iconName, optionsOrWeight)` -> `Promise<{ viewBox, elements, d? } | null>` (accepts legacy string `weight` OR options `{ family, weight, fill, grad, opsz }` for backward compatibility)
  - Instance properties: `font_family`, `font_weight` (`'300'`), `icon_fill` (`'0'`), `icon_grad` (`'0'`), `icon_opsz` (`'24'`), `font_color`, `icon_background`, `icon_class`, `icon_width` (`'200'`), `font_size` (`'140'`).
  - Instance methods: `draw(element)`, `exportPNG(resolution = 128)`, `generateSVG(size = 50)`.

- [ ] **Step 1: Verify live `fonts.gstatic.com` SVG URL patterns**

Run:
```bash
python3 -c '
import urllib.request
urls = [
  "https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsoutlined/home/wght300fill1/24px.svg",
  "https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsrounded/home/wght300/24px.svg",
  "https://fonts.gstatic.com/s/i/short-term/release/materialsymbolssharp/home/default/24px.svg",
  "https://fonts.gstatic.com/s/i/short-term/release/materialiconstwotone/home/default/24px.svg",
  "https://fonts.gstatic.com/s/i/short-term/release/materialiconsoutlined/home/default/24px.svg",
]
for u in urls:
  req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"})
  with urllib.request.urlopen(req) as r:
    body = r.read().decode("utf-8")
    print(r.status, u.split("/")[-4:], "len:", len(body), "paths:", body.count("<path"))
'
```
Expected: HTTP 200 for all 5 URLs; `materialiconstwotone` shows `paths >= 2` (and/or `opacity=".3"`). If any axis segment order differs (e.g. `fill1` vs `wght300fill1` vs `wght300grad200fill1`), adjust `buildGstaticUrls` accordingly.

- [ ] **Step 2: Write failing Node unit tests for `WETH_ICON`**

Create `tests/test_weth_icon.mjs` (importing/evaluating `js/weth_icon.js` via `vm` or ESM-compatible check):
```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../js/weth_icon.js', import.meta.url), 'utf8');
const context = { console, window: {}, document: {}, fetch: async () => ({ ok: false }) };
vm.createContext(context);
vm.runInContext(`${code}\nthis.WETH_ICON = WETH_ICON;`, context);
const WETH_ICON = context.WETH_ICON;

test('FAMILIES contains all 8 Google Fonts families', () => {
    assert.equal(WETH_ICON.FAMILIES.length, 8);
    assert.equal(WETH_ICON.getFamilyConfig('Material Symbols Outlined').variable, true);
    assert.equal(WETH_ICON.getFamilyConfig('Material Icons Two Tone').variable, false);
    assert.equal(WETH_ICON.getFamilyConfig('Material Icons Two Tone').slug, 'materialiconstwotone');
});

test('buildVariationSettings formats FILL, wght, GRAD, opsz', () => {
    const s = WETH_ICON.buildVariationSettings({ fill: '1', weight: '500', grad: '-25', opsz: '48' });
    assert.equal(s, "'FILL' 1, 'wght' 500, 'GRAD' -25, 'opsz' 48");
});

test('buildGstaticUrls builds variable axis variants and classic default URL', () => {
    const symUrls = WETH_ICON.buildGstaticUrls('home', 'Material Symbols Rounded', {
        weight: '300', fill: '1', grad: '200', opsz: '48'
    });
    assert.ok(symUrls[0].includes('/materialsymbolsrounded/home/'));
    assert.ok(symUrls[0].endsWith('/48px.svg'));
    assert.ok(symUrls.some(u => u.endsWith('/default/24px.svg')));

    const classicUrls = WETH_ICON.buildGstaticUrls('home', 'Material Icons Two Tone', { weight: '300', fill: '1' });
    assert.deepEqual(classicUrls, [
        'https://fonts.gstatic.com/s/i/short-term/release/materialiconstwotone/home/default/24px.svg'
    ]);
});

test('parseSvgVector preserves Two Tone opacity and strips fill="none" spacer paths', () => {
    const twoToneSvg = `<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M12 5.69l5 4.5V18h-2v-6H9v6H7v-7.81l5-4.5" opacity=".3"/><path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z"/></svg>`;
    const parsed = WETH_ICON.parseSvgVector(twoToneSvg);
    assert.equal(parsed.viewBox, '0 0 24 24');
    assert.equal(parsed.elements.length, 2);
    assert.equal(parsed.elements[0].attrs.opacity, '.3');
    assert.equal(parsed.elements[1].attrs.opacity, undefined);
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `node --test tests/test_weth_icon.mjs`
Expected: FAIL (`WETH_ICON.FAMILIES` is `undefined`, etc.)

- [ ] **Step 4: Implement 8-family support in `js/weth_icon.js`**

- Add `static FAMILIES` (8 entries matching the Family Registry table) and `static getFamilyConfig(familyName)`.
- Add constructor defaults: `this.icon_fill = "0"`, `this.icon_grad = "0"`, `this.icon_opsz = "24"` (alongside existing `font_family: "Material Symbols Outlined"`, `font_weight: "300"`).
- Add `static buildVariationSettings({ fill, weight, grad, opsz })`.
- Update `_getEffectiveWeight()` and `_getVariationSettings()`:
  - If `getFamilyConfig(this.font_family).variable` is `true`, return `this.font_weight` and `buildVariationSettings(...)`.
  - If `false` (classic `Material Icons*`), return `'400'` and `'normal'`.
- Update `_draw(element)` to append `this.canvas` to `document.getElementById(element)` **before** calling `this._drawScene(this._ctx)` so `fontVariationSettings` is computed before `fillText()`.
- Update `_setUp()` and `_drawText()` to apply `_getEffectiveWeight()` in `ctx.font` and `_getVariationSettings()` in `this.canvas.style.fontVariationSettings`.
- Update `_setText()` vertical offset: `0.093` for variable `Material Symbols*`, `0` for classic `Material Icons*`.
- Update `exportPNG(resolution = 128)` to set `offCanvas.style.fontVariationSettings = this._getVariationSettings()`, temporarily append `offCanvas` (offscreen `position:fixed;left:-9999px;visibility:hidden`) to `document.body` around `this._drawScene(offCtx)`, and remove it in `finally`.
- Update `_getUnicodeAndFontWeight()` to use `this.font_family` instead of hardcoded `'Material Symbols Outlined'` (or skip DOM probe when `iconName` is already a non-empty string, since ligatures use `iconName` directly).
- Add `static buildGstaticUrls(iconName, familyName, options)` and `static parseSvgVector(svgText)` (using `DOMParser` when available in browser, and attribute-preserving regex parser in Node/non-DOM). Skip elements with `fill="none"`; preserve `d`, `cx`, `cy`, `r`, `rx`, `ry`, `x`, `y`, `width`, `height`, `points`, `opacity`, `fill-opacity`, `fill-rule`, `clip-rule`.
- Update `static async fetchVectorPath(iconName, optionsOrWeight = '300')` to accept either a weight string (backward compatible) or `{ family, weight, fill, grad, opsz }`, cache by full key `${slug}_${variant}_${opsz}`, and return `{ viewBox, elements, d }`.
- Update `async generateSVG(size = 50)` to render all `iconVector.elements` with `fill="${this.font_color}"` (preserving `opacity` / `fill-opacity` for Two Tone), and use `this.font_family` + `_getEffectiveWeight()` in the `<text>` fallback.

- [ ] **Step 5: Run unit tests to verify they pass**

Run: `node --test tests/test_weth_icon.mjs`
Expected: All 4 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add js/weth_icon.js tests/test_weth_icon.mjs
git commit -m "feat(engine): support 8 Google Fonts icon families, variable axes, and Two Tone SVG"
```

---

### Task 3: Studio UI, Google Fonts Loading & O(1) Grid Styling (`index.html`, `css/style.css`)

**Files:**
- Modify: `index.html`
- Modify: `css/style.css`
- Create: `tests/test_ui_integration.mjs`

**Interfaces:**
- Consumes:
  - `MATERIAL_ICONS_CATALOG.families`, `MATERIAL_ICONS_CATALOG.icons[i].f` (from Task 1)
  - `WETH_ICON`, `WETH_ICON.FAMILIES`, `WETH_ICON.getFamilyConfig`, `WETH_ICON.buildVariationSettings`, `WETH_ICON.fetchVectorPath` (from Task 2)
- Produces:
  - Google Fonts `<link>` tags for all 8 families in `index.html` `<head>`
  - Controls in `index.html`:
    - `#iconFontFamily` (`<select>` with all 8 families grouped into Material Symbols / Material Icons)
    - `#variableAxesControls` container with `#iconFill` (checkbox or segmented toggle `0`/`1`), `#iconWeight` (`<select>` `100..700`), `#iconGrad` (`<select>` `-25`, `0`, `200`), `#iconOpsz` (`<select>` `20`, `24`, `40`, `48`)
    - `#variableAxesHint` (shown when a classic family is active)
  - Functions in `index.html`: `onFamilyChange()`, `syncVariableAxesState()`, `updateGridTypography()`, updated `filterIcons()`, `getCurrentIconInstance()`, `generate()`.
  - CSS variables on `#catalogGrid` (`--grid-icon-family`, `--grid-icon-weight`, `--grid-icon-variations`) applied to `.icon-card-glyph` in `css/style.css`.

- [ ] **Step 1: Write failing UI integration test**

Create `tests/test_ui_integration.mjs`:
```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');

test('index.html loads all 8 Google Fonts icon families', () => {
    const requiredFamilies = [
        'Material+Symbols+Outlined',
        'Material+Symbols+Rounded',
        'Material+Symbols+Sharp',
        'Material+Icons',
        'Material+Icons+Outlined',
        'Material+Icons+Round',
        'Material+Icons+Sharp',
        'Material+Icons+Two+Tone'
    ];
    for (const fam of requiredFamilies) {
        assert.ok(html.includes(fam), `Missing Google Font link for ${fam}`);
    }
});

test('index.html has family selector and variable axis controls', () => {
    for (const id of ['iconFontFamily', 'variableAxesControls', 'iconFill', 'iconWeight', 'iconGrad', 'iconOpsz']) {
        assert.ok(html.includes(`id="${id}"`), `Missing control #${id}`);
    }
});

test('css/style.css uses CSS custom properties for dynamic grid glyphs', () => {
    assert.ok(css.includes('--grid-icon-family'));
    assert.ok(css.includes('--grid-icon-weight'));
    assert.ok(css.includes('--grid-icon-variations'));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/test_ui_integration.mjs`
Expected: FAIL (missing Google Font links, controls, and CSS custom properties)

- [ ] **Step 3: Update `css/style.css` for family selector, variable axis controls, disabled state, and O(1) grid glyph variables**

- Update `.icon-card-glyph` to use:
  - `font-family: var(--grid-icon-family, 'Material Symbols Outlined') !important;`
  - `font-weight: var(--grid-icon-weight, 300) !important;`
  - `font-variation-settings: var(--grid-icon-variations, 'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24);`
- Add styles for `.control-select`, `.axes-controls-grid` (2x2 grid for Fill/Peso/Grade/Opsz), `.axes-controls-grid.is-disabled` (`opacity: 0.45; pointer-events: none;`), and `.axes-hint`.

- [ ] **Step 4: Update `index.html` with 8 Google Fonts links, Inspector controls, bitmask filtering, and O(1) grid updates**

- Add Google Fonts `<link>` tags in `<head>` for the 3 variable Material Symbols families (`opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200`) and 5 classic Material Icons families (`display=block`).
- Add `#iconFontFamily` `<select>` and `#variableAxesControls` (`#iconFill`, `#iconWeight`, `#iconGrad`, `#iconOpsz`, `#variableAxesHint`) inside the `Personalização` section of `.studio-inspector`.
- Implement `onFamilyChange()`: calls `syncVariableAxesState()`, `updateGridTypography()`, `filterIcons()`, and `generate()`.
- Implement `syncVariableAxesState()`: checks `WETH_ICON.getFamilyConfig(family).variable`; toggles `disabled` on `#iconFill`, `#iconWeight`, `#iconGrad`, `#iconOpsz`, toggles `.is-disabled` on `#variableAxesControls`, and toggles `#variableAxesHint` visibility.
- Implement `updateGridTypography()`: sets `--grid-icon-family`, `--grid-icon-weight`, `--grid-icon-variations` on `#catalogGrid`.
- Update `filterIcons()` to filter `MATERIAL_ICONS_CATALOG.icons` by `(icon.f & familyBit) !== 0` in addition to `currentCategory` and `searchQuery`.
- Update `getCurrentIconInstance()` and `generate()` to pass `font_family`, `font_weight`, `icon_fill`, `icon_grad`, `icon_opsz` to `WETH_ICON` and `WETH_ICON.fetchVectorPath(...)`.

- [ ] **Step 5: Run all automated tests & verify in headless/local browser**

Run:
```bash
python3 -m unittest tests/test_sync_catalog.py -v
node --test tests/test_weth_icon.mjs tests/test_ui_integration.mjs
```
Expected: All unit & integration tests PASS.
Additionally, serve locally on `127.0.0.1` (`python3 -m http.server 8765 --bind 127.0.0.1`) and verify in browser:
1. Switching between `Material Symbols Outlined` (`FILL=1`, `wght=600`), `Material Symbols Rounded`, `Material Symbols Sharp` updates grid cards, Canvas preview, PNG export, and SVG export.
2. Switching to `Material Icons Two Tone` disables variable axes, filters grid to icons supporting Two Tone, renders Two Tone glyphs in grid/preview, and `downloadSVG()` produces a valid `50x50` SVG containing multiple `<path>` elements with preserved `opacity=".3"`.

- [ ] **Step 6: Commit**

```bash
git add index.html css/style.css tests/test_ui_integration.mjs
git commit -m "feat(ui): add 8-family selector, variable axes controls, and dynamic grid rendering"
```
