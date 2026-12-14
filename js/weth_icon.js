class WETH_ICON {
    static FAMILIES = [
        { name: "Material Symbols Outlined", bit: 1, slug: "materialsymbolsoutlined", variable: true },
        { name: "Material Symbols Rounded", bit: 2, slug: "materialsymbolsrounded", variable: true },
        { name: "Material Symbols Sharp", bit: 4, slug: "materialsymbolssharp", variable: true },
        { name: "Material Icons", bit: 8, slug: "materialicons", variable: false },
        { name: "Material Icons Outlined", bit: 16, slug: "materialiconsoutlined", variable: false },
        { name: "Material Icons Round", bit: 32, slug: "materialiconsround", variable: false },
        { name: "Material Icons Sharp", bit: 64, slug: "materialiconssharp", variable: false },
        { name: "Material Icons Two Tone", bit: 128, slug: "materialiconstwotone", variable: false }
    ];

    static getFamilyConfig(familyName) {
        return WETH_ICON.FAMILIES.find(f => f.name === familyName) || WETH_ICON.FAMILIES[0];
    }

    static buildVariationSettings({ fill = "0", weight = "300", grad = "0", opsz = "24" } = {}) {
        return `'FILL' ${fill}, 'wght' ${weight}, 'GRAD' ${grad}, 'opsz' ${opsz}`;
    }

    constructor(settings) {
        // Valores padrão
        this.font_color = "#ffffff";
        this.font_family = "Material Symbols Outlined";
        this.font_weight = "300"; // Light por padrão
        this.icon_fill = "0";
        this.icon_grad = "0";
        this.icon_opsz = "24";
        this.icon_version = null;
        this.icon_provider = "material";
        this.icon_vector = null;
        this.icon_background = "#05285B";
        this.icon_class = "person";
        this.icon_width = "200"; // Tamanho fixo do ícone
        this.font_size = "140";  // Tamanho calibrado e aumentado suavemente em relação à moldura (70%)
        this.weth_version = "25.0";

        // Aplica configurações personalizadas, exceto tamanhos
        if (settings != null) {
            // Copia todas as configurações, exceto tamanho do ícone e fonte
            const settingsCopy = { ...settings };
            delete settingsCopy.icon_width;
            delete settingsCopy.font_size;

            // Aplica as configurações, mantendo os tamanhos fixos
            Object.assign(this, settingsCopy);
        }

        this.icon_vector = WETH_ICON._normalizeIconVector(this.icon_vector);

        if (!("icon_text" in (settings || {}))) {
            this.icon_class = this._normalizeIconClass(this.icon_class);
            if (settings != null) {
                let ufw = this._getUnicodeAndFontWeight(this.icon_class);
                this.icon_text = ufw[0];
            } else {
                this.icon_text = this.icon_class;
            }
        }

        this._canvas = false;
        this._ctx = false;
        this._isFontLoaded = false;
    }

    _getEffectiveWeight() {
        const family = WETH_ICON.getFamilyConfig(this.font_family);
        return family.variable ? String(this.font_weight || "300") : "400";
    }

    _getVariationSettings() {
        const family = WETH_ICON.getFamilyConfig(this.font_family);
        if (!family.variable) {
            return "normal";
        }
        return WETH_ICON.buildVariationSettings({
            fill: this.icon_fill ?? "0",
            weight: this.font_weight || "300",
            grad: this.icon_grad ?? "0",
            opsz: this.icon_opsz || "24"
        });
    }

    _applyFontVariationSettings(canvas) {
        if (canvas && canvas.style) {
            canvas.style.fontVariationSettings = this._getVariationSettings();
        }
    }

    _normalizeIconClass(iconClass) {
        if (!iconClass) return "person";

        // Para Material Icons, apenas retorna o nome do ícone
        return iconClass.trim();
    }

    draw(element) {
        document.fonts.ready.then(() => this._draw(element));
    }

    _draw(element) {
        this._setUp();
        const container = document.getElementById(element);
        if (container) {
            container.appendChild(this.canvas);
        }
        this._drawScene(this._ctx);
    }

    _drawScene(ctx) {
        this._setBackground(ctx);
        if (this.icon_vector) {
            this._setVector(ctx);
        } else {
            this._setText(ctx);
        }
        this._setInlineShadow(ctx);
        this._setGradient(ctx);
    }

    _setUp() {
        this.canvas = document.createElement("canvas");
        this.canvas.setAttribute("class", "weth-icon-canvas");
        this.canvas.height = this.icon_width;
        this.canvas.width = this.icon_width;
        this._applyFontVariationSettings(this.canvas);
        this._ctx = this.canvas.getContext("2d");

        // Limpar canvas e garantir transparência
        this._ctx.clearRect(0, 0, this.icon_width, this.icon_width);
        this._ctx.globalAlpha = 1.0; // Garantir opacidade total

        this._ctx.font = `${this._getEffectiveWeight()} ${this.font_size}px "${this.font_family}"`;
    }

    _setBackground(ctx = this._ctx) {
        let radius = this.icon_width * 0.047;
        ctx.beginPath();
        switch (this.weth_version) {
            case "25.0":
                ctx.moveTo(radius, 0);
                ctx.lineTo(this.icon_width - radius, 0);
                ctx.arcTo(this.icon_width, 0, this.icon_width, radius, radius);
                ctx.lineTo(this.icon_width, this.icon_width - radius);
                ctx.arcTo(this.icon_width, this.icon_width, this.icon_width - radius, this.icon_width, radius);
                ctx.lineTo(radius, this.icon_width);
                ctx.arcTo(0, this.icon_width, 0, this.icon_width - radius, radius);
                ctx.lineTo(0, radius);
                ctx.arcTo(0, 0, this.icon_width - radius, 0, radius);
                break;
            default:
                console.log("Not supported version selected.");
                break;
        }
        ctx.clip();
        ctx.fillStyle = this.icon_background;
        ctx.fill();
    }

    static _normalizeIconVector(vector) {
        if (!vector || typeof vector !== "object") return null;
        const viewBox = vector.viewBox || "0 0 24 24";
        if (Array.isArray(vector.elements) && vector.elements.length > 0) {
            const firstPath = vector.elements.find(el => el.tag === "path" && el.attrs && el.attrs.d);
            return {
                viewBox,
                elements: vector.elements,
                d: vector.d || (firstPath ? firstPath.attrs.d : undefined)
            };
        }
        if (typeof vector.d === "string" && vector.d.trim().length > 0) {
            return {
                viewBox,
                elements: [{ tag: "path", attrs: { d: vector.d } }],
                d: vector.d
            };
        }
        return null;
    }

    static computeVectorTransform(viewBox, boxX, boxY, boxSize) {
        const parts = String(viewBox || "0 0 24 24").trim().split(/[\s,]+/).map(Number);
        const [minX, minY, vbW, vbH] = (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0)
            ? parts
            : [0, 0, 24, 24];
        const scale = Math.min(boxSize / vbW, boxSize / vbH);
        const drawW = vbW * scale;
        const drawH = vbH * scale;
        const translateX = boxX + (boxSize - drawW) / 2 - minX * scale;
        const translateY = boxY + (boxSize - drawH) / 2 - minY * scale;
        return { scale, translateX, translateY };
    }

    static getVectorBoxRatio(provider = "material") {
        return (provider === "fontawesome" || provider === "simple") ? 0.56 : 0.70;
    }

    _setVector(ctx = this._ctx) {
        if (!this.icon_vector || !Array.isArray(this.icon_vector.elements)) return;
        const width = parseInt(this.icon_width);
        const iconSize = width * WETH_ICON.getVectorBoxRatio(this.icon_provider);
        const offset = (width - iconSize) / 2;
        const tr = WETH_ICON.computeVectorTransform(this.icon_vector.viewBox, offset, offset, iconSize);

        ctx.save();
        ctx.translate(tr.translateX, tr.translateY);
        ctx.scale(tr.scale, tr.scale);
        for (const el of this.icon_vector.elements) {
            if (el.tag !== "path" || !el.attrs || !el.attrs.d || typeof Path2D === "undefined") {
                continue;
            }
            ctx.save();
            const op = parseFloat(el.attrs["fill-opacity"] ?? el.attrs.opacity ?? "1");
            if (Number.isFinite(op) && op < 1) {
                ctx.globalAlpha *= op;
            }
            ctx.fillStyle = this.font_color;
            ctx.fill(new Path2D(el.attrs.d));
            ctx.restore();
        }
        ctx.restore();
    }

    _setText(ctx = this._ctx) {
        // Centralização vertical óptica calibrada para em-square de Material Symbols
        const isVariable = WETH_ICON.getFamilyConfig(this.font_family).variable;
        const centerX = parseInt(this.icon_width) / 2;
        const offsetRatio = isVariable ? 0.093 : 0;
        const centerY = (parseInt(this.icon_width) / 2) + Math.round(parseInt(this.font_size) * offsetRatio);
        this._drawText(ctx, this.icon_text, this.font_color, centerX, centerY, this.font_size);
    }

    _drawText(ctx, text, color, centerX, centerY, font_size) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.font = `${this._getEffectiveWeight()} ${font_size}px "${this.font_family}"`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${text}`, centerX, centerY);
        ctx.restore();
    }

    _pSBC(p, c0, c1, l) {
        let r, g, b, P, f, t, h, i = parseInt, m = Math.round, a = typeof c1 == "string";
        if (typeof p != "number" || p < -1 || p > 1 || typeof c0 != "string" || (c0[0] != "r" && c0[0] != "#") || (c1 && !a)) return null;
        if (!this.pSBCr) this.pSBCr = d => {
            let n = d.length, x = {};
            if (n > 9) {
                ([r, g, b, a] = d = d.split(",")), (n = d.length);
                if (n < 3 || n > 4) return null;
                (x.r = i(r[3] == "a" ? r.slice(5) : r.slice(4))), (x.g = i(g)), (x.b = i(b)), (x.a = a ? parseFloat(a) : -1);
            } else {
                if (n == 8 || n == 6 || n < 4) return null;
                if (n < 6) d = "#" + d[1] + d[1] + d[2] + d[2] + d[3] + d[3] + (n > 4 ? d[4] + d[4] : "");
                d = i(d.slice(1), 16);
                if (n == 9 || n == 5) (x.r = (d >> 24) & 255), (x.g = (d >> 16) & 255), (x.b = (d >> 8) & 255), (x.a = m((d & 255) / 0.255) / 1000);
                else (x.r = d >> 16), (x.g = (d >> 8) & 255), (x.b = d & 255), (x.a = -1);
            }
            return x;
        };
        (h = c0.length > 9), (h = a ? (c1.length > 9 ? true : c1 == "c" ? !h : false) : h), (f = this.pSBCr(c0)), (P = p < 0),
            (t = c1 && c1 != "c" ? this.pSBCr(c1) : P ? { r: 0, g: 0, b: 0, a: -1 } : { r: 255, g: 255, b: 255, a: -1 }), (p = P ? p * -1 : p), (P = 1 - p);
        if (!f || !t) return null;
        if (l) (r = m(P * f.r + p * t.r)), (g = m(P * f.g + p * t.g)), (b = m(P * f.b + p * t.b));
        else (r = m((P * f.r ** 2 + p * t.r ** 2) ** 0.5)), (g = m((P * f.g ** 2 + p * t.g ** 2) ** 0.5)), (b = m((P * f.b ** 2 + p * t.b ** 2) ** 0.5));
        (a = f.a), (t = t.a), (f = a >= 0 || t >= 0), (a = f ? (a < 0 ? t : t < 0 ? a : a * P + t * p) : 0);
        if (h) return "rgb" + (f ? "a(" : "(") + r + "," + g + "," + b + (f ? "," + m(a * 1000) / 1000 : "") + ")";
        else return "#" + (4294967296 + r * 16777216 + g * 65536 + b * 256 + (f ? m(a * 255) : 0)).toString(16).slice(1, f ? undefined : -2);
    }


    _setInlineShadow(ctx = this._ctx) {
        switch (this.weth_version) {
            case "25.0":
                let is_radius = this.icon_width * 0.047;
                let is_height = this.icon_width * 0.015;
                ctx.save();
                ctx.globalAlpha = 0.4;
                ctx.fillStyle = "#282F33";
                ctx.beginPath();
                ctx.moveTo(is_radius - is_height, this.icon_width);
                ctx.lineTo(this.icon_width - is_radius, this.icon_width);
                ctx.arcTo(this.icon_width, this.icon_width, this.icon_width, this.icon_width - is_radius, is_radius);
                ctx.lineTo(this.icon_width, this.icon_width - (is_radius + is_height));
                ctx.arcTo(this.icon_width, this.icon_width - is_height, this.icon_width - is_radius, this.icon_width - is_height, is_radius);
                ctx.lineTo(is_radius, this.icon_width - is_height);
                ctx.arcTo(0, this.icon_width - is_height, 0, this.icon_width - (is_radius + is_height), is_radius);
                ctx.lineTo(0, this.icon_width - is_height);
                ctx.arcTo(0, this.icon_width, is_radius - is_height, this.icon_width, is_radius);
                ctx.fill();
                ctx.fillStyle = "#FFFFFF";
                ctx.beginPath();
                ctx.moveTo(is_radius - is_height, 0);
                ctx.lineTo(this.icon_width - is_radius, 0);
                ctx.arcTo(this.icon_width, 0, this.icon_width, is_radius - is_height, is_radius);
                ctx.lineTo(this.icon_width, is_radius + 2);
                ctx.arcTo(this.icon_width, is_height, this.icon_width - is_radius, is_height, is_radius);
                ctx.lineTo(is_radius, is_height);
                ctx.arcTo(0, is_height, 0, is_radius + is_height, is_radius);
                ctx.lineTo(0, is_radius);
                ctx.arcTo(0, 0, is_radius - is_height, 0, is_radius);
                ctx.fill();
                ctx.restore();
                break;
            default:
                console.log("Not supported version selected.");
                break;
        }
    }

    _setGradient(ctx = this._ctx) {
        switch (this.weth_version) {
            case "25.0":
                ctx.save();
                ctx.globalAlpha = 0.2;
                var gradient = ctx.createLinearGradient(0, this.icon_width, this.icon_width, 0);
                gradient.addColorStop(0, "rgba(0,0,0,0)");
                gradient.addColorStop(1, "#FFFFFF");
                ctx.fillStyle = gradient;
                ctx.fillRect(0, 0, this.icon_width, this.icon_width);
                ctx.restore();
                break;
            default:
                console.log("Not supported version selected.");
                break;
        }
    }

    _getUnicodeAndFontWeight(iconName) {
        if (!iconName || String(iconName).trim().length === 0) {
            console.warn("Nome de ícone inválido:", iconName);
            return ["person", this._getEffectiveWeight()];
        }
        return [String(iconName).trim(), this._getEffectiveWeight()];
    }

    exportPNG(resolution = 128) {
        const offCanvas = document.createElement("canvas");
        offCanvas.width = resolution;
        offCanvas.height = resolution;
        offCanvas.style.position = "fixed";
        offCanvas.style.left = "-9999px";
        offCanvas.style.visibility = "hidden";
        this._applyFontVariationSettings(offCanvas);

        const offCtx = offCanvas.getContext("2d");
        let attached = false;
        try {
            if (typeof document !== "undefined" && document.body) {
                document.body.appendChild(offCanvas);
                attached = true;
            }
            offCtx.clearRect(0, 0, resolution, resolution);
            offCtx.save();
            const scale = resolution / parseInt(this.icon_width);
            offCtx.scale(scale, scale);

            this._drawScene(offCtx);
            offCtx.restore();

            return offCanvas.toDataURL("image/png");
        } finally {
            if (attached && document.body) {
                document.body.removeChild(offCanvas);
            }
        }
    }

    static _resolveCatalogIconVersion(cleanName) {
        if (typeof MATERIAL_ICONS_CATALOG !== "undefined" && MATERIAL_ICONS_CATALOG && Array.isArray(MATERIAL_ICONS_CATALOG.icons)) {
            const entry = MATERIAL_ICONS_CATALOG.icons.find(item => item && item.n === cleanName);
            if (entry && entry.v != null) {
                return entry.v;
            }
        }
        return null;
    }

    static buildGstaticUrls(iconName, familyNameOrOptions = "Material Symbols Outlined", maybeOptions = {}) {
        const cleanName = (iconName || "person").trim().toLowerCase();
        const isOptionsFirst = typeof familyNameOrOptions === "object" && familyNameOrOptions !== null;
        const options = isOptionsFirst ? familyNameOrOptions : (maybeOptions || {});
        const familyName = isOptionsFirst
            ? (options.family || "Material Symbols Outlined")
            : (familyNameOrOptions || "Material Symbols Outlined");
        const family = WETH_ICON.getFamilyConfig(familyName);
        const shortTermBase = `https://fonts.gstatic.com/s/i/short-term/release/${family.slug}/${cleanName}`;

        if (!family.variable) {
            const version = options.version != null
                ? options.version
                : WETH_ICON._resolveCatalogIconVersion(cleanName);
            const fallbackUrl = `${shortTermBase}/default/24px.svg`;
            if (version != null && String(version).trim() !== "") {
                const cleanVersion = String(version).trim().replace(/^v/i, "");
                return [
                    `https://fonts.gstatic.com/s/i/${family.slug}/${cleanName}/v${cleanVersion}/24px.svg`,
                    fallbackUrl
                ];
            }
            return [fallbackUrl];
        }

        const weight = String(options.weight || "300");
        const fill = String(options.fill ?? "0");
        const grad = String(options.grad ?? "0");
        const opsz = String(options.opsz || "24");

        const parts = [];
        if (weight !== "400") parts.push(`wght${weight}`);
        if (grad !== "0") parts.push(`grad${grad.replace("-", "N")}`);
        if (fill === "1") parts.push("fill1");

        const variant = parts.length > 0 ? parts.join("") : "default";
        const candidates = [
            `${shortTermBase}/${variant}/${opsz}px.svg`,
            `${shortTermBase}/${variant}/24px.svg`,
            `${shortTermBase}/wght${weight}/24px.svg`,
            `${shortTermBase}/default/24px.svg`
        ];

        return [...new Set(candidates)];
    }

    static parseSvgVector(svgText) {
        if (!svgText || typeof svgText !== "string") return null;

        const vbMatch = svgText.match(/viewBox=["']([^"']+)["']/i);
        const viewBox = vbMatch ? vbMatch[1] : "0 -960 960 960";
        const allowedAttrs = [
            "d", "cx", "cy", "r", "rx", "ry", "x", "y",
            "width", "height", "points", "x1", "y1", "x2", "y2",
            "opacity", "fill-opacity", "fill-rule", "clip-rule"
        ];
        const shapeTags = ["path", "circle", "rect", "polygon", "polyline", "ellipse", "line"];
        const elements = [];

        if (typeof DOMParser !== "undefined") {
            try {
                const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
                const svgEl = doc.querySelector("svg");
                if (svgEl) {
                    const nodes = svgEl.querySelectorAll(shapeTags.join(","));
                    for (const node of nodes) {
                        const fillAttr = node.getAttribute("fill");
                        if (fillAttr && fillAttr.trim().toLowerCase() === "none") continue;
                        const attrs = {};
                        for (const key of allowedAttrs) {
                            const val = node.getAttribute(key);
                            if (val !== null) attrs[key] = val;
                        }
                        if (Object.keys(attrs).length > 0) {
                            elements.push({ tag: node.tagName.toLowerCase(), attrs });
                        }
                    }
                    if (elements.length > 0) {
                        const firstPath = elements.find(el => el.tag === "path" && el.attrs.d);
                        return {
                            viewBox: svgEl.getAttribute("viewBox") || viewBox,
                            elements,
                            d: firstPath ? firstPath.attrs.d : undefined
                        };
                    }
                }
            } catch (err) {
                // Fallback para parser regex
            }
        }

        const tagRegex = new RegExp(`<(${shapeTags.join("|")})\\b([^>]*)/?>`, "gi");
        const attrRegex = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
        let match;
        while ((match = tagRegex.exec(svgText)) !== null) {
            const tag = match[1].toLowerCase();
            const rawAttrs = match[2] || "";
            const parsedAttrs = {};
            let attrMatch;
            attrRegex.lastIndex = 0;
            while ((attrMatch = attrRegex.exec(rawAttrs)) !== null) {
                parsedAttrs[attrMatch[1].toLowerCase()] = attrMatch[2] ?? attrMatch[3] ?? "";
            }
            if (parsedAttrs.fill && parsedAttrs.fill.trim().toLowerCase() === "none") {
                continue;
            }
            const attrs = {};
            for (const key of allowedAttrs) {
                if (parsedAttrs[key] !== undefined) {
                    attrs[key] = parsedAttrs[key];
                }
            }
            if (Object.keys(attrs).length > 0) {
                elements.push({ tag, attrs });
            }
        }

        if (elements.length === 0) return null;
        const firstPath = elements.find(el => el.tag === "path" && el.attrs.d);
        return {
            viewBox,
            elements,
            d: firstPath ? firstPath.attrs.d : undefined
        };
    }

    static getLocalMaterialVector(iconName, opts = {}) {
        if (typeof MATERIAL_VECTORS_DEFAULT === "undefined" || !MATERIAL_VECTORS_DEFAULT) {
            return null;
        }
        const family = opts.family || "Material Symbols Outlined";
        const weight = String(opts.weight || "300");
        const fill = String(opts.fill ?? "0");
        const grad = String(opts.grad ?? "0");
        const opsz = String(opts.opsz || "24");
        if (family !== "Material Symbols Outlined" || weight !== "300" || fill !== "0" || grad !== "0" || opsz !== "24") {
            return null;
        }
        const cleanName = String(iconName || "").trim().toLowerCase();
        const d = MATERIAL_VECTORS_DEFAULT[cleanName];
        if (typeof d === "string" && d.length > 0) {
            return {
                viewBox: "0 -960 960 960",
                elements: [{ tag: "path", attrs: { d } }],
                d
            };
        }
        return null;
    }

    static async fetchVectorPath(iconName, optionsOrWeight = "300") {
        if (!iconName) iconName = "person";
        const cleanName = iconName.trim().toLowerCase();

        const opts = (typeof optionsOrWeight === "object" && optionsOrWeight !== null)
            ? optionsOrWeight
            : { weight: optionsOrWeight || "300" };

        const familyName = opts.family || "Material Symbols Outlined";
        const family = WETH_ICON.getFamilyConfig(familyName);
        const weight = family.variable ? String(opts.weight || "300") : "400";
        const fill = family.variable ? String(opts.fill ?? "0") : "0";
        const grad = family.variable ? String(opts.grad ?? "0") : "0";
        const opsz = family.variable ? String(opts.opsz || "24") : "24";
        const version = !family.variable
            ? (opts.version != null ? opts.version : WETH_ICON._resolveCatalogIconVersion(cleanName))
            : null;

        const cacheKey = `${family.slug}_${cleanName}_w${weight}_f${fill}_g${grad}_o${opsz}_v${version ?? "default"}`;

        if (!WETH_ICON._vectorCache) {
            WETH_ICON._vectorCache = {};
        }
        if (WETH_ICON._vectorCache[cacheKey]) {
            return WETH_ICON._vectorCache[cacheKey];
        }

        const localVector = WETH_ICON.getLocalMaterialVector(cleanName, {
            family: family.name,
            weight,
            fill,
            grad,
            opsz
        });
        if (localVector) {
            WETH_ICON._vectorCache[cacheKey] = localVector;
            return localVector;
        }

        const urls = WETH_ICON.buildGstaticUrls(cleanName, family.name, { weight, fill, grad, opsz, version });

        for (const url of urls) {
            try {
                const resp = await fetch(url);
                if (resp.ok) {
                    const text = await resp.text();
                    const parsed = WETH_ICON.parseSvgVector(text);
                    if (parsed) {
                        WETH_ICON._vectorCache[cacheKey] = parsed;
                        return parsed;
                    }
                }
            } catch (err) {
                // Tenta próxima URL
            }
        }

        console.warn(`[WETH_ICON] Não foi possível carregar vetor do ícone '${cleanName}' (${family.slug})`);
        return null;
    }

    async generateSVG(size = 50) {
        const scale = size / parseInt(this.icon_width);
        const radius = (parseInt(this.icon_width) * 0.047 * scale).toFixed(2);
        const is_height = (parseInt(this.icon_width) * 0.015 * scale).toFixed(2);
        const shadowBottomY = (size - parseFloat(is_height)).toFixed(2);

        // Tamanho do ícone calibrado por provedor para equivalência visual na moldura
        const ratio = WETH_ICON.getVectorBoxRatio(this.icon_provider);
        const iconSize = (size * ratio).toFixed(2);
        const offset = ((size - parseFloat(iconSize)) / 2).toFixed(2);

        const effectiveWeight = this._getEffectiveWeight();
        const iconVector = this.icon_vector || await WETH_ICON.fetchVectorPath(this.icon_class, {
            family: this.font_family,
            weight: effectiveWeight,
            fill: this.icon_fill,
            grad: this.icon_grad,
            opsz: this.icon_opsz,
            version: this.icon_version
        });

        let iconSvgContent = "";
        if (iconVector && Array.isArray(iconVector.elements) && iconVector.elements.length > 0) {
            const innerElements = iconVector.elements.map(el => {
                const attrPairs = Object.entries(el.attrs).map(([k, v]) => `${k}="${v}"`);
                attrPairs.push(`fill="${this.font_color}"`);
                return `<${el.tag} ${attrPairs.join(" ")}/>`;
            }).join("\n            ");
            iconSvgContent = `
        <svg x="${offset}" y="${offset}" width="${iconSize}" height="${iconSize}" viewBox="${iconVector.viewBox}" preserveAspectRatio="xMidYMid meet">
            ${innerElements}
        </svg>`;
        } else {
            // Fallback caso ocorra falha de rede
            const fontSize = (parseInt(this.font_size) * scale).toFixed(1);
            const centerX = (size / 2).toFixed(1);
            const centerY = (size / 2).toFixed(1);
            iconSvgContent = `
        <text x="${centerX}" y="${centerY}" text-anchor="middle" dominant-baseline="central"
              font-family="'${this.font_family}'" font-size="${fontSize}"
              font-weight="${effectiveWeight}" fill="${this.font_color}">${this.icon_text}</text>`;
        }

        return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
        <linearGradient id="overlayGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.2"/>
        </linearGradient>
        <clipPath id="wethClip">
            <rect width="${size}" height="${size}" rx="${radius}"/>
        </clipPath>
    </defs>
    <g clip-path="url(#wethClip)">
        <rect width="${size}" height="${size}" fill="${this.icon_background}"/>
        <rect width="${size}" height="${size}" fill="url(#overlayGrad)"/>
        <path d="M0 0h${size}v${is_height}h-${size}z" fill="#FFFFFF" fill-opacity="0.4"/>
        <path d="M0 ${shadowBottomY}h${size}v${is_height}h-${size}z" fill="#282F33" fill-opacity="0.4"/>${iconSvgContent}
    </g>
</svg>`;
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = WETH_ICON;
}