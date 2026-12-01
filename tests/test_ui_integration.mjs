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
        iconBackgroundColor: createMockElement('iconBackgroundColor', '#05285B'),
        icon: createMockElement('icon'),
        catalogGrid: createMockElement('catalogGrid'),
        catalogGridScroll: createMockElement('catalogGridScroll'),
        catalogCategories: createMockElement('catalogCategories'),
        catalogSearch: createMockElement('catalogSearch', ''),
        catalogCounter: createMockElement('catalogCounter')
    };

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

    const context = {
        console,
        document: documentMock,
        WETH_ICON: MockWethIcon,
        MATERIAL_ICONS_CATALOG: catalogMock,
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
