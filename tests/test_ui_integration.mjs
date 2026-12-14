import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');

function extractInlineScript(source) {
    const match = source.match(/<script>\s*([\s\S]*?)<\/script>/);
    assert.ok(match, 'Expected inline <script> block in index.html');
    return match[1];
}

function createMockElement(id, initialValue = '') {
    const classes = new Set();
    const styleMap = {};
    return {
        id,
        value: initialValue,
        checked: false,
        disabled: false,
        hidden: false,
        innerHTML: '',
        textContent: '',
        title: '',
        dataset: {},
        children: [],
        scrollTop: 0,
        scrollHeight: 0,
        clientHeight: 0,
        className: '',
        style: {
            display: '',
            setProperty(name, val) {
                styleMap[name] = String(val);
            },
            getPropertyValue(name) {
                return styleMap[name] || '';
            }
        },
        classList: {
            add(...tokens) {
                for (const t of tokens) classes.add(t);
            },
            remove(...tokens) {
                for (const t of tokens) classes.delete(t);
            },
            toggle(token, force) {
                if (force === undefined) {
                    if (classes.has(token)) classes.delete(token);
                    else classes.add(token);
                } else if (force) {
                    classes.add(token);
                } else {
                    classes.delete(token);
                }
            },
            contains(token) {
                return classes.has(token);
            }
        },
        appendChild(child) {
            this.children.push(child);
            return child;
        },
        removeChild(child) {
            const idx = this.children.indexOf(child);
            if (idx !== -1) this.children.splice(idx, 1);
            return child;
        },
        click() {},
        addEventListener() {},
        remove() {}
    };
}

function loadStudioContext() {
    const elements = {
        iconFontFamily: createMockElement('iconFontFamily', 'Material Symbols Outlined'),
        variableAxesControls: createMockElement('variableAxesControls'),
        variableAxesHint: createMockElement('variableAxesHint'),
        iconFill: createMockElement('iconFill', '0'),
        iconWeight: createMockElement('iconWeight', '300'),
        iconGrad: createMockElement('iconGrad', '0'),
        iconOpsz: createMockElement('iconOpsz', '24'),
        iconClass: createMockElement('iconClass', 'person'),
        iconFontColor: createMockElement('iconFontColor', '#FFFFFF'),
        iconFontColorText: createMockElement('iconFontColorText', '#FFFFFF'),
        iconBackgroundColor: createMockElement('iconBackgroundColor', '#05285B'),
        iconBackgroundColorText: createMockElement('iconBackgroundColorText', '#05285B'),
        icon: createMockElement('icon'),
        catalogGrid: createMockElement('catalogGrid'),
        catalogGridScroll: createMockElement('catalogGridScroll'),
        catalogCategories: createMockElement('catalogCategories'),
        catalogSearch: createMockElement('catalogSearch', ''),
        catalogCounter: createMockElement('catalogCounter'),
        brandColorHint: createMockElement('brandColorHint'),
        brandColorBadge: createMockElement('brandColorBadge'),
        iconSetWebsite: createMockElement('iconSetWebsite'),
        topbarProviderLink: createMockElement('topbarProviderLink'),
        topbarProviderLabel: createMockElement('topbarProviderLabel')
    };
    elements.brandColorHint.hidden = true;

    const createdLinks = [];
    const documentMock = {
        body: createMockElement('body'),
        addEventListener() {},
        getElementById(id) {
            return elements[id] || null;
        },
        querySelectorAll() {
            return [];
        },
        createElement(tag) {
            const el = createMockElement(tag);
            if (tag === 'a') createdLinks.push(el);
            return el;
        },
        createDocumentFragment() {
            return {
                children: [],
                appendChild(child) {
                    this.children.push(child);
                    return child;
                }
            };
        }
    };

    const FAMILIES = [
        { name: 'Material Symbols Outlined', bit: 1, slug: 'materialsymbolsoutlined', variable: true },
        { name: 'Material Symbols Rounded', bit: 2, slug: 'materialsymbolsrounded', variable: true },
        { name: 'Material Symbols Sharp', bit: 4, slug: 'materialsymbolssharp', variable: true },
        { name: 'Material Icons', bit: 8, slug: 'materialicons', variable: false },
        { name: 'Material Icons Outlined', bit: 16, slug: 'materialiconsoutlined', variable: false },
        { name: 'Material Icons Round', bit: 32, slug: 'materialiconsround', variable: false },
        { name: 'Material Icons Sharp', bit: 64, slug: 'materialiconssharp', variable: false },
        { name: 'Material Icons Two Tone', bit: 128, slug: 'materialiconstwotone', variable: false }
    ];

    class MockWethIcon {
        constructor(settings) {
            Object.assign(this, settings);
        }
        draw() {}
        exportPNG(resolution) {
            return `data:image/png;base64,mock-${resolution}`;
        }
        async generateSVG(size) {
            return `<svg viewBox="0 0 ${size} ${size}"></svg>`;
        }
    }
    MockWethIcon.FAMILIES = FAMILIES;
    MockWethIcon.getFamilyConfig = (name) => FAMILIES.find((f) => f.name === name) || FAMILIES[0];
    MockWethIcon.buildVariationSettings = ({ fill = '0', weight = '300', grad = '0', opsz = '24' } = {}) =>
        `'FILL' ${fill}, 'wght' ${weight}, 'GRAD' ${grad}, 'opsz' ${opsz}`;
    MockWethIcon.lastFetchCall = null;
    MockWethIcon.fetchVectorPath = async (name, options) => {
        MockWethIcon.lastFetchCall = { name, options };
        return null;
    };

    const catalogMock = {
        families: FAMILIES,
        categories: { ui: 'Interface' },
        icons: [
            { n: 'home', c: 'ui', t: 'home house', f: 255, v: 15 },
            { n: 'symbols_only', c: 'ui', t: 'symbols', f: 1 },
            { n: 'twotone_only', c: 'ui', t: 'twotone', f: 128, v: 9 },
            { n: 'legacy_no_mask', c: 'ui', t: 'legacy' }
        ]
    };

    const faCatalogMock = {
        families: [
            { id: 'fa-solid', name: 'Font Awesome Solid', bit: 1, variable: false },
            { id: 'fa-regular', name: 'Font Awesome Regular', bit: 2, variable: false },
            { id: 'fa-brands', name: 'Font Awesome Brands', bit: 4, variable: false }
        ],
        categories: { ui: 'Interface', brands: 'Marcas' },
        icons: [
            { n: 'house', l: 'House', c: 'ui', f: 1, t: 'house home', v: { '1': ['0 0 576 512', 'M575.8 255.5Z'] } },
            { n: 'github', l: 'GitHub', c: 'brands', f: 4, t: 'github git', v: { '4': ['0 0 496 512', 'M165.9 397.4Z'] } }
        ]
    };

    const simpleCatalogMock = {
        families: [
            { id: 'simple-icons', name: 'Simple Icons', bit: 1, variable: false }
        ],
        categories: { brands: 'Marcas' },
        icons: [
            { n: 'github', l: 'GitHub', c: 'brands', f: 1, t: 'github git', hex: '181717', d: 'M12 .297Z' },
            { n: 'googlecloud', l: 'Google Cloud', c: 'brands', f: 1, t: 'google cloud', hex: '4285F4', d: 'M12.1 2.1Z' }
        ]
    };

    const context = {
        console,
        document: documentMock,
        WETH_ICON: MockWethIcon,
        MATERIAL_ICONS_CATALOG: catalogMock,
        MATERIAL_VECTORS_DEFAULT: { home: 'M160-120Z' },
        FONTAWESOME_CATALOG: faCatalogMock,
        SIMPLE_ICONS_CATALOG: simpleCatalogMock,
        Blob,
        URL: {
            createObjectURL: () => 'blob:mock-svg',
            revokeObjectURL: () => {}
        },
        setTimeout,
        clearTimeout
    };
    vm.createContext(context);
    vm.runInContext(extractInlineScript(html), context);
    return { context, elements, createdLinks };
}

test('index.html loads all 8 Google Fonts icon families in <head>', () => {
    const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i);
    assert.ok(headMatch, 'Expected <head> section in index.html');
    const head = headMatch[1];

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
        assert.ok(head.includes(fam), `Missing Google Font link for ${fam}`);
    }
});

test('index.html has family selector and variable axis controls', () => {
    for (const id of [
        'iconFontFamily',
        'variableAxesControls',
        'variableAxesHint',
        'iconFill',
        'iconWeight',
        'iconGrad',
        'iconOpsz'
    ]) {
        assert.ok(html.includes(`id="${id}"`), `Missing control #${id}`);
    }

    const familyNames = [
        'Material Symbols Outlined',
        'Material Symbols Rounded',
        'Material Symbols Sharp',
        'Material Icons',
        'Material Icons Outlined',
        'Material Icons Round',
        'Material Icons Sharp',
        'Material Icons Two Tone'
    ];
    for (const name of familyNames) {
        assert.ok(html.includes(`value="${name}"`), `Missing family option "${name}"`);
    }
});

test('css/style.css uses CSS custom properties on .icon-card-glyph and styles disabled axes', () => {
    assert.ok(css.includes('--grid-icon-family'), 'Missing --grid-icon-family in css/style.css');
    assert.ok(css.includes('--grid-icon-weight'), 'Missing --grid-icon-weight in css/style.css');
    assert.ok(css.includes('--grid-icon-variations'), 'Missing --grid-icon-variations in css/style.css');
    assert.match(
        css,
        /\.icon-card-glyph\s*\{[^}]*var\(--grid-icon-family/,
        '.icon-card-glyph must use var(--grid-icon-family)'
    );
    assert.match(
        css,
        /\.icon-card-glyph\s*\{[^}]*var\(--grid-icon-weight/,
        '.icon-card-glyph must use var(--grid-icon-weight)'
    );
    assert.match(
        css,
        /\.icon-card-glyph\s*\{[^}]*var\(--grid-icon-variations/,
        '.icon-card-glyph must use var(--grid-icon-variations)'
    );
    assert.ok(css.includes('.is-disabled'), 'Missing .is-disabled styling in css/style.css');
});

test('filterIcons filters by family bitmask with safe fallback when icon.f is absent', () => {
    const { context, elements } = loadStudioContext();

    // Material Symbols Outlined (bit 1): home (255), symbols_only (1), legacy_no_mask (fallback)
    elements.iconFontFamily.value = 'Material Symbols Outlined';
    context.filterIcons();
    let names = vm.runInContext('filteredIcons.map(i => i.n)', context);
    assert.deepEqual(names, ['home', 'symbols_only', 'legacy_no_mask']);

    // Material Icons Two Tone (bit 128): home (255), twotone_only (128), legacy_no_mask (fallback)
    elements.iconFontFamily.value = 'Material Icons Two Tone';
    context.filterIcons();
    names = vm.runInContext('filteredIcons.map(i => i.n)', context);
    assert.deepEqual(names, ['home', 'twotone_only', 'legacy_no_mask']);
});

test('updateGridTypography updates CSS custom properties on #catalogGrid', () => {
    const { context, elements } = loadStudioContext();

    elements.iconFontFamily.value = 'Material Symbols Rounded';
    elements.iconFill.checked = true;
    elements.iconFill.value = '1';
    elements.iconWeight.value = '600';
    elements.iconGrad.value = '200';
    elements.iconOpsz.value = '48';

    context.updateGridTypography();
    assert.equal(elements.catalogGrid.style.getPropertyValue('--grid-icon-family'), "'Material Symbols Rounded'");
    assert.equal(elements.catalogGrid.style.getPropertyValue('--grid-icon-weight'), '600');
    assert.equal(
        elements.catalogGrid.style.getPropertyValue('--grid-icon-variations'),
        "'FILL' 1, 'wght' 600, 'GRAD' 200, 'opsz' 48"
    );

    // Classic family forces weight 400 and variations normal
    elements.iconFontFamily.value = 'Material Icons Two Tone';
    context.updateGridTypography();
    assert.equal(elements.catalogGrid.style.getPropertyValue('--grid-icon-family'), "'Material Icons Two Tone'");
    assert.equal(elements.catalogGrid.style.getPropertyValue('--grid-icon-weight'), '400');
    assert.equal(elements.catalogGrid.style.getPropertyValue('--grid-icon-variations'), 'normal');
});

test('syncVariableAxesState disables #variableAxesControls for classic families and re-enables for variable families', () => {
    const { context, elements } = loadStudioContext();

    elements.iconFontFamily.value = 'Material Icons Outlined';
    context.syncVariableAxesState();
    assert.equal(elements.variableAxesControls.classList.contains('is-disabled'), true);
    assert.equal(elements.iconFill.disabled, true);
    assert.equal(elements.iconWeight.disabled, true);
    assert.equal(elements.iconGrad.disabled, true);
    assert.equal(elements.iconOpsz.disabled, true);
    assert.equal(elements.variableAxesHint.hidden, false);

    elements.iconFontFamily.value = 'Material Symbols Sharp';
    context.syncVariableAxesState();
    assert.equal(elements.variableAxesControls.classList.contains('is-disabled'), false);
    assert.equal(elements.iconFill.disabled, false);
    assert.equal(elements.iconWeight.disabled, false);
    assert.equal(elements.iconGrad.disabled, false);
    assert.equal(elements.iconOpsz.disabled, false);
    assert.equal(elements.variableAxesHint.hidden, true);
});

test('getCurrentIconInstance and generate forward icon_version from catalog icon.v', () => {
    const { context, elements } = loadStudioContext();

    elements.iconFontFamily.value = 'Material Icons Two Tone';
    elements.iconClass.value = 'twotone_only';
    context.generate();

    const instance = context.getCurrentIconInstance();
    assert.equal(instance.icon_version, 9);
    assert.equal(context.WETH_ICON.lastFetchCall.name, 'twotone_only');
    assert.equal(context.WETH_ICON.lastFetchCall.options.family, 'Material Icons Two Tone');
    assert.equal(context.WETH_ICON.lastFetchCall.options.version, 9);

    // Icon without v in catalog falls back to null
    elements.iconClass.value = 'symbols_only';
    context.generate();
    assert.equal(context.getCurrentIconInstance().icon_version, null);
    assert.equal(context.WETH_ICON.lastFetchCall.options.version, null);
});

test('downloadPNG(128), downloadPNGHi()/downloadPNG(512) and downloadSVG() use expected filenames', async () => {
    const { context, createdLinks } = loadStudioContext();

    context.downloadPNG(128);
    assert.equal(createdLinks.at(-1).download, 'icon.png');

    context.downloadPNGHi();
    assert.equal(createdLinks.at(-1).download, 'icon_hi.png');

    context.downloadPNG(512);
    assert.equal(createdLinks.at(-1).download, 'icon_hi.png');

    await context.downloadSVG();
    assert.equal(createdLinks.at(-1).download, 'icon.svg');
});

test('index.html loads multi-provider catalogs and renders Material | Font Awesome | Simple tabs', () => {
    for (const scriptSrc of [
        'js/material_vectors_default.js',
        'js/fontawesome_catalog.js',
        'js/simple_icons_catalog.js'
    ]) {
        assert.ok(html.includes(scriptSrc), `Missing script tag for ${scriptSrc}`);
    }
    for (const provider of ['material', 'fontawesome', 'simple']) {
        assert.ok(html.includes(`data-provider="${provider}"`), `Missing provider tab for ${provider}`);
    }
    assert.equal(html.includes('id="topbarProviderLink"'), false, 'Top-right external provider button should be removed');
});

test('setProvider("fontawesome") switches families, disables variable axes, and filters FONTAWESOME_CATALOG', () => {
    const { context, elements } = loadStudioContext();
    context.setProvider('fontawesome');

    assert.equal(vm.runInContext('activeProvider', context), 'fontawesome');
    assert.equal(elements.variableAxesControls.classList.contains('is-disabled'), true);
    assert.equal(elements.iconFill.disabled, true);
    const names = vm.runInContext('filteredIcons.map(i => i.n)', context);
    assert.deepEqual(names, ['house']);

    elements.iconFontFamily.value = 'Font Awesome Brands';
    context.onFamilyChange();
    const brandNames = vm.runInContext('filteredIcons.map(i => i.n)', context);
    assert.deepEqual(brandNames, ['github']);
});

test('setProvider("simple") renders inline SVG cards and applyBrandColor updates background and font colors', () => {
    const { context, elements } = loadStudioContext();
    context.setProvider('simple');

    assert.equal(vm.runInContext('activeProvider', context), 'simple');
    assert.equal(elements.catalogGrid.children.length > 0, true);
    const firstCard = elements.catalogGrid.children[0].children[0];
    assert.ok(firstCard.innerHTML.includes('class="icon-card-svg"'), 'Expected inline SVG card for Simple Icons');
    assert.equal(elements.brandColorHint.hidden, false);

    context.applyBrandColor('bg');
    assert.equal(elements.iconBackgroundColor.value.toUpperCase(), '#181717');
    assert.equal(elements.iconBackgroundColorText.value.toUpperCase(), '#181717');
});

test('getCurrentIconInstance forwards icon_provider and icon_vector for fontawesome and simple', () => {
    const { context, elements } = loadStudioContext();

    context.setProvider('fontawesome');
    elements.iconClass.value = 'house';
    let instance = context.getCurrentIconInstance();
    assert.equal(instance.icon_provider, 'fontawesome');
    assert.equal(instance.icon_vector.viewBox, '0 0 576 512');
    assert.equal(instance.icon_vector.d, 'M575.8 255.5Z');

    context.setProvider('simple');
    elements.iconClass.value = 'googlecloud';
    instance = context.getCurrentIconInstance();
    assert.equal(instance.icon_provider, 'simple');
    assert.equal(instance.icon_vector.viewBox, '0 0 24 24');
    assert.equal(instance.icon_vector.d, 'M12.1 2.1Z');
});
