import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../js/weth_icon.js', import.meta.url), 'utf8');

function loadWethIcon(extraGlobals = {}) {
    const context = {
        console: { ...console, log: () => {}, warn: () => {} },
        window: {},
        document: {
            fonts: { ready: Promise.resolve() },
            createElement: () => ({
                setAttribute: () => {},
                style: {},
                getContext: () => ({
                    clearRect: () => {},
                    save: () => {},
                    restore: () => {},
                    scale: () => {},
                    beginPath: () => {},
                    moveTo: () => {},
                    lineTo: () => {},
                    arcTo: () => {},
                    clip: () => {},
                    fill: () => {},
                    fillRect: () => {},
                    fillText: () => {},
                    createLinearGradient: () => ({ addColorStop: () => {} })
                }),
                toDataURL: () => 'data:image/png;base64,stub'
            }),
            getElementById: () => null,
            body: {
                appendChild: () => {},
                removeChild: () => {}
            }
        },
        fetch: async () => ({ ok: false }),
        ...extraGlobals
    };
    vm.createContext(context);
    vm.runInContext(`${code}\nthis.WETH_ICON = WETH_ICON;`, context);
    return context.WETH_ICON;
}

test('FAMILIES contains all 8 Google Fonts families with bitmasks and slugs', () => {
    const WETH_ICON = loadWethIcon();
    assert.equal(WETH_ICON.FAMILIES.length, 8);
    assert.deepEqual(
        Array.from(WETH_ICON.FAMILIES.map(f => f.bit)),
        [1, 2, 4, 8, 16, 32, 64, 128]
    );
    assert.equal(WETH_ICON.getFamilyConfig('Material Symbols Outlined').variable, true);
    assert.equal(WETH_ICON.getFamilyConfig('Material Symbols Outlined').slug, 'materialsymbolsoutlined');
    assert.equal(WETH_ICON.getFamilyConfig('Material Icons Two Tone').variable, false);
    assert.equal(WETH_ICON.getFamilyConfig('Material Icons Two Tone').slug, 'materialiconstwotone');
    // Fallback to default family when unknown
    assert.equal(WETH_ICON.getFamilyConfig('Unknown Family').name, 'Material Symbols Outlined');
});

test('constructor preserves backward-compatible defaults and new axis defaults', () => {
    const WETH_ICON = loadWethIcon();
    const icon = new WETH_ICON();
    assert.equal(icon.font_family, 'Material Symbols Outlined');
    assert.equal(icon.font_weight, '300');
    assert.equal(icon.icon_fill, '0');
    assert.equal(icon.icon_grad, '0');
    assert.equal(icon.icon_opsz, '24');
    assert.equal(icon.icon_version, null);
    assert.equal(icon.icon_width, '200');
    assert.equal(icon.font_size, '140');
});

test('buildVariationSettings formats FILL, wght, GRAD, opsz', () => {
    const WETH_ICON = loadWethIcon();
    const s = WETH_ICON.buildVariationSettings({ fill: '1', weight: '500', grad: '-25', opsz: '48' });
    assert.equal(s, "'FILL' 1, 'wght' 500, 'GRAD' -25, 'opsz' 48");
});

test('classic families force weight 400 and fontVariationSettings normal', () => {
    const WETH_ICON = loadWethIcon();
    const classic = new WETH_ICON({
        font_family: 'Material Icons Two Tone',
        font_weight: '300',
        icon_fill: '1',
        icon_grad: '200',
        icon_opsz: '48',
        icon_text: 'home'
    });
    assert.equal(classic._getEffectiveWeight(), '400');
    assert.equal(classic._getVariationSettings(), 'normal');

    const variable = new WETH_ICON({
        font_family: 'Material Symbols Rounded',
        font_weight: '300',
        icon_fill: '1',
        icon_grad: '0',
        icon_opsz: '24',
        icon_text: 'home'
    });
    assert.equal(variable._getEffectiveWeight(), '300');
    assert.equal(variable._getVariationSettings(), "'FILL' 1, 'wght' 300, 'GRAD' 0, 'opsz' 24");
});

test('buildGstaticUrls builds variable axis variants and classic default URL', () => {
    const WETH_ICON = loadWethIcon();
    const symUrls = WETH_ICON.buildGstaticUrls('home', 'Material Symbols Rounded', {
        weight: '300', fill: '1', grad: '200', opsz: '48'
    });
    assert.ok(symUrls[0].includes('/materialsymbolsrounded/home/'));
    assert.ok(symUrls[0].endsWith('/48px.svg'));
    assert.ok(symUrls.some(u => u.endsWith('/default/24px.svg')));

    const classicUrls = WETH_ICON.buildGstaticUrls('home', 'Material Icons Two Tone', {
        weight: '300', fill: '1'
    });
    assert.deepEqual(Array.from(classicUrls), [
        'https://fonts.gstatic.com/s/i/short-term/release/materialiconstwotone/home/default/24px.svg'
    ]);

    const versionedClassicUrls = WETH_ICON.buildGstaticUrls('home', 'Material Icons Two Tone', {
        version: 15
    });
    assert.deepEqual(Array.from(versionedClassicUrls), [
        'https://fonts.gstatic.com/s/i/materialiconstwotone/home/v15/24px.svg',
        'https://fonts.gstatic.com/s/i/short-term/release/materialiconstwotone/home/default/24px.svg'
    ]);

    const optionsFirstUrls = WETH_ICON.buildGstaticUrls('home', {
        family: 'Material Icons',
        version: '16'
    });
    assert.deepEqual(Array.from(optionsFirstUrls), [
        'https://fonts.gstatic.com/s/i/materialicons/home/v16/24px.svg',
        'https://fonts.gstatic.com/s/i/short-term/release/materialicons/home/default/24px.svg'
    ]);
});

test('buildGstaticUrls resolves classic version from global MATERIAL_ICONS_CATALOG when omitted', () => {
    const WETH_ICON = loadWethIcon({
        MATERIAL_ICONS_CATALOG: {
            icons: [{ n: 'home', c: 'hm', t: 'home', f: 255, v: 15 }]
        }
    });
    const urls = WETH_ICON.buildGstaticUrls('home', 'Material Icons Outlined');
    assert.deepEqual(Array.from(urls), [
        'https://fonts.gstatic.com/s/i/materialiconsoutlined/home/v15/24px.svg',
        'https://fonts.gstatic.com/s/i/short-term/release/materialiconsoutlined/home/default/24px.svg'
    ]);
});

test('parseSvgVector preserves Two Tone opacity and strips fill="none" spacer elements', () => {
    const WETH_ICON = loadWethIcon();
    const twoToneSvg = `<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24"><rect width="24" height="24" fill="none"/><path d="M0 0h24v24H0V0z" fill="none"/><path d="M12 5.69l5 4.5V18h-2v-6H9v6H7v-7.81l5-4.5" opacity=".3"/><path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z"/></svg>`;
    const parsed = WETH_ICON.parseSvgVector(twoToneSvg);
    assert.equal(parsed.viewBox, '0 0 24 24');
    assert.equal(parsed.elements.length, 2);
    assert.equal(parsed.elements[0].tag, 'path');
    assert.equal(parsed.elements[0].attrs.opacity, '.3');
    assert.equal(parsed.elements[1].attrs.opacity, undefined);
});

test('fetchVectorPath supports legacy weight signature and options object, and generateSVG renders multi-path Two Tone', async () => {
    const requestedUrls = [];
    const twoToneSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M12 5.69l5 4.5V18h-2v-6H9v6H7v-7.81l5-4.5" opacity=".3"/><path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z"/></svg>`;
    const WETH_ICON = loadWethIcon({
        fetch: async (url) => {
            requestedUrls.push(url);
            return { ok: true, text: async () => twoToneSvg };
        }
    });

    const legacy = await WETH_ICON.fetchVectorPath('home', '300');
    assert.ok(legacy.d);
    assert.equal(legacy.elements.length, 2);
    assert.ok(requestedUrls[0].includes('/materialsymbolsoutlined/home/'));

    const icon = new WETH_ICON({
        icon_class: 'home',
        icon_text: 'home',
        font_family: 'Material Icons Two Tone',
        font_color: '#ff0000',
        icon_version: 15
    });
    const svg = await icon.generateSVG(50);
    assert.ok(requestedUrls.includes('https://fonts.gstatic.com/s/i/materialiconstwotone/home/v15/24px.svg'));
    assert.ok(svg.includes('opacity=".3"'));
    assert.ok(svg.includes('fill="#ff0000"'));
    assert.ok(!svg.includes('M0 0h24v24H0V0z'));
});

test('_draw and exportPNG attach canvas to DOM before _drawScene and exportPNG cleans up in finally', () => {
    const events = [];
    const mockCtx = {
        clearRect: () => {},
        save: () => {},
        restore: () => {},
        scale: () => {},
        beginPath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        arcTo: () => {},
        clip: () => {},
        fill: () => {},
        fillRect: () => {},
        fillText: () => { events.push('fillText'); },
        createLinearGradient: () => ({ addColorStop: () => {} })
    };
    const WETH_ICON = loadWethIcon({
        document: {
            fonts: { ready: Promise.resolve() },
            createElement: () => ({
                setAttribute: () => {},
                style: {},
                getContext: () => mockCtx,
                toDataURL: () => 'data:image/png;base64,ok'
            }),
            getElementById: () => ({
                appendChild: () => { events.push('container.appendChild'); }
            }),
            body: {
                appendChild: () => { events.push('body.appendChild'); },
                removeChild: () => { events.push('body.removeChild'); }
            }
        }
    });

    const icon = new WETH_ICON({
        icon_class: 'home',
        icon_text: 'home',
        font_family: 'Material Symbols Rounded',
        font_weight: '500',
        icon_fill: '1'
    });

    icon._draw('preview');
    assert.ok(events.indexOf('container.appendChild') < events.indexOf('fillText'));

    events.length = 0;
    const png = icon.exportPNG(128);
    assert.equal(png, 'data:image/png;base64,ok');
    assert.deepEqual(events, ['body.appendChild', 'fillText', 'body.removeChild']);
});
