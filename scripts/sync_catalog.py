#!/usr/bin/env python3
"""
Sincronizador do Catálogo Oficial de Ícones (Material Symbols & Icons)
para o WETH Icon Studio.

Obtém metadados diretamente da API oficial do Google Fonts e do repositório
de fontes variáveis do Material Design, catalogando todos os ícones disponíveis,
suas categorias e tags de busca em inglês e português.
"""

import argparse
import io
import json
import re
import tarfile
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter
from pathlib import Path

# URLs oficiais do Google
METADATA_URL = "https://fonts.google.com/metadata/icons?key=material_symbols&incomplete=true"
CODEPOINTS_URL = "https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined%5BFILL%2CGRAD%2Copsz%2Cwght%5D.codepoints"

# Registro oficial das 8 famílias Google Fonts e seus bits no bitmask
FAMILIES = [
    {"id": "materialsymbolsoutlined", "name": "Material Symbols Outlined", "bit": 1, "variable": True},
    {"id": "materialsymbolsrounded", "name": "Material Symbols Rounded", "bit": 2, "variable": True},
    {"id": "materialsymbolssharp", "name": "Material Symbols Sharp", "bit": 4, "variable": True},
    {"id": "materialicons", "name": "Material Icons", "bit": 8, "variable": False},
    {"id": "materialiconsoutlined", "name": "Material Icons Outlined", "bit": 16, "variable": False},
    {"id": "materialiconsround", "name": "Material Icons Round", "bit": 32, "variable": False},
    {"id": "materialiconssharp", "name": "Material Icons Sharp", "bit": 64, "variable": False},
    {"id": "materialiconstwotone", "name": "Material Icons Two Tone", "bit": 128, "variable": False},
]

# Categorias oficiais em português (palavra única, padrão WETH)
CATEGORIES = {
    "actions": "Ações",
    "activities": "Atividades",
    "android": "Android",
    "av": "Mídia",
    "business": "Negócios",
    "communication": "Comunicação",
    "hardware": "Hardware",
    "home": "Ambientes",
    "household": "Doméstico",
    "image": "Imagens",
    "maps": "Mapas",
    "privacy": "Segurança",
    "social": "Social",
    "text": "Edição",
    "transit": "Transporte",
    "travel": "Viagem",
    "ui": "Interface"
}

# Mapeamento de categorias brutas (Google Fonts / legadas) para o padrão WETH
RAW_CATEGORY_MAP = {
    "Actions": "actions",
    "Activities": "activities",
    "Android": "android",
    "Audio&Video": "av",
    "Business": "business",
    "Communicate": "communication",
    "Hardware": "hardware",
    "Home": "home",
    "Household": "household",
    "Images": "image",
    "Maps": "maps",
    "Privacy": "privacy",
    "Social": "social",
    "Text": "text",
    "Transit": "transit",
    "Travel": "travel",
    "UI actions": "ui",
    # Categorias legadas de Material Icons
    "action": "actions",
    "alert": "ui",
    "av": "av",
    "communication": "communication",
    "content": "text",
    "device": "hardware",
    "editor": "text",
    "file": "text",
    "hardware": "hardware",
    "home": "home",
    "image": "image",
    "maps": "maps",
    "navigation": "maps",
    "notification": "ui",
    "places": "maps",
    "search": "ui",
    "social": "social",
    "toggle": "ui"
}

# Sinônimos e termos frequentes em português para busca intuitiva
PT_SYNONYMS = {
    "database": ["banco", "dados", "bd", "sql"],
    "folder": ["pasta", "diretorio"],
    "delete": ["lixeira", "excluir", "remover", "apagar"],
    "add": ["adicionar", "novo", "criar", "mais"],
    "edit": ["editar", "alterar", "lapis", "modificar"],
    "settings": ["configuracoes", "ajustes", "engrenagem", "opcoes"],
    "person": ["usuario", "perfil", "pessoa", "cliente", "conta"],
    "home": ["inicio", "casa", "principal"],
    "search": ["busca", "pesquisa", "lupa", "procurar"],
    "shopping_cart": ["carrinho", "compras", "loja", "venda"],
    "mail": ["email", "mensagem", "correio", "carta"],
    "chat": ["conversa", "bate-papo", "dialogo", "mensagem"],
    "lock": ["cadeado", "senha", "trancar", "bloquear", "seguranca"],
    "key": ["chave", "acesso", "seguranca"],
    "star": ["estrela", "favorito", "destaque"],
    "heart": ["coracao", "curtir", "favorito", "amor"],
    "check": ["confirmar", "sucesso", "marcar", "ok", "correto"],
    "close": ["fechar", "cancelar", "sair", "bloquear"],
    "help": ["ajuda", "duvida", "suporte", "faq"],
    "notifications": ["sino", "notificacao", "alerta", "aviso"],
    "calendar_today": ["calendario", "agenda", "data"],
    "schedule": ["relogio", "hora", "tempo", "horario"],
    "download": ["baixar", "descarregar", "salvar"],
    "upload": ["enviar", "subir", "carregar"],
    "share": ["compartilhar", "dividir"],
    "print": ["imprimir", "impressora"],
    "image": ["foto", "imagem", "figura"],
    "videocam": ["video", "camera", "gravacao", "filme"],
    "music_note": ["musica", "som", "audio"],
    "shield": ["escudo", "protecao", "seguranca"],
    "warning": ["aviso", "alerta", "atencao", "perigo"],
    "info": ["informacao", "detalhes", "ajuda"],
    "filter_alt": ["filtro", "filtrar"],
    "refresh": ["atualizar", "recarregar", "sincronizar"],
    "flag": ["bandeira", "marcador", "sinal"],
    "sell": ["etiqueta", "tag", "preco", "venda"],
    "location_on": ["mapa", "localizacao", "local", "endereco", "pino", "onde"],
    "directions_car": ["carro", "veiculo", "transporte", "auto"],
    "cloud": ["nuvem", "armazenamento", "remoto"],
    "wifi": ["rede", "conexao", "sinal", "internet"],
    "battery_full": ["bateria", "energia", "carga"],
    "call": ["telefone", "celular", "ligar", "chamada"],
    "code": ["codigo", "programacao", "desenvolvimento", "dev"],
    "bug_report": ["erro", "defeito", "problema", "bug"],
    "bar_chart": ["grafico", "relatorio", "estatistica", "analise"],
    "account_balance_wallet": ["carteira", "dinheiro", "saldo"],
    "credit_card": ["cartao", "credito", "debito", "pagamento"],
    "contract": ["contrato", "acordo", "documento", "termo"],
    "receipt_long": ["fatura", "nota", "recibo", "comprovante"],
    "calculate": ["calculadora", "calculo", "conta"],
    "table_chart": ["tabela", "planilha", "dados"],
    "build": ["ferramenta", "manutencao", "conserto"],
    "history": ["historico", "passado", "registro"],
    "logout": ["sair", "desconectar", "encerrar"],
    "login": ["entrar", "conectar", "autenticar"]
}


def remove_accents(input_str: str) -> str:
    """Remove acentuações mantendo texto limpo."""
    nfkd_form = unicodedata.normalize("NFKD", input_str)
    return "".join([c for c in nfkd_form if not unicodedata.combining(c)])


def clean_tags(name: str, raw_tags: list) -> str:
    """Compila e normaliza tags para pesquisa rápida."""
    words = set()

    # Partes do próprio nome do ícone
    clean_name = remove_accents(name.lower())
    words.add(clean_name)
    for part in clean_name.split("_"):
        if part:
            words.add(part)

    # Processa tags oficiais
    for t in raw_tags:
        clean_t = remove_accents(str(t).lower())
        for sub in re.split(r"[\s\-_,./]+", clean_t):
            sub = sub.strip()
            if sub and len(sub) > 1:
                words.add(sub)

    # Adiciona sinônimos em português se houver correspondência
    for ref_name, synonyms in PT_SYNONYMS.items():
        if ref_name == name or ref_name in name:
            for s in synonyms:
                words.add(remove_accents(s.lower()))

    return " ".join(sorted(words))


def fetch_url(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
    with urllib.request.urlopen(req) as resp:
        return resp.read().decode("utf-8")


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
    with urllib.request.urlopen(req) as resp:
        return resp.read()


FA_FAMILIES = [
    {"id": "fa-solid", "name": "Font Awesome Solid", "bit": 1, "variable": False},
    {"id": "fa-regular", "name": "Font Awesome Regular", "bit": 2, "variable": False},
    {"id": "fa-brands", "name": "Font Awesome Brands", "bit": 4, "variable": False},
]

FA_STYLE_BITS = {"solid": 1, "regular": 2, "brands": 4}

FA_CATEGORIES = {
    "ui": "Interface",
    "brands": "Marcas",
    "business": "Negócios",
    "communication": "Comunicação",
    "media": "Mídia",
    "files": "Arquivos",
    "security": "Segurança",
    "arrows": "Setas",
    "other": "Outros",
}

SIMPLE_FAMILIES = [
    {"id": "simple-icons", "name": "Simple Icons", "bit": 1, "variable": False},
]

SIMPLE_CATEGORIES = {
    "brands": "Marcas",
}


def extract_svg_vector(svg_text: str):
    """Extrai (viewBox, d) de um SVG simples com um ou mais <path>."""
    if not svg_text or not isinstance(svg_text, str):
        return None
    view_box = "0 0 24 24"
    paths = []
    try:
        root = ET.fromstring(svg_text)
        view_box = root.attrib.get("viewBox") or view_box
        for elem in root.iter():
            tag = elem.tag.split("}")[-1].lower()
            if tag == "path":
                if elem.attrib.get("fill", "").strip().lower() == "none":
                    continue
                d = (elem.attrib.get("d") or "").strip()
                if d:
                    paths.append(d)
    except ET.ParseError:
        vb_match = re.search(r'viewBox=["\']([^"\']+)["\']', svg_text, re.I)
        if vb_match:
            view_box = vb_match.group(1)
        for m in re.finditer(r'<path\b[^>]*\bd=["\']([^"\']+)["\']', svg_text, re.I):
            d = m.group(1).strip()
            if d:
                paths.append(d)

    if not paths:
        return None
    return (view_box, " ".join(paths))


def _infer_fa_category(name: str, free_styles: list, terms: list, categories_map: dict | None = None) -> str:
    if categories_map and name in categories_map:
        return categories_map[name]
    if free_styles == ["brands"]:
        return "brands"
    haystack = " ".join([name] + [str(t) for t in terms]).lower()
    if any(k in haystack for k in ("arrow", "chevron", "angle", "caret", "sort", "direction")):
        return "arrows"
    if any(k in haystack for k in ("lock", "shield", "key", "security", "user-secret", "fingerprint")):
        return "security"
    if any(k in haystack for k in ("file", "folder", "document", "copy", "paste", "clipboard", "book")):
        return "files"
    if any(k in haystack for k in ("comment", "envelope", "mail", "phone", "message", "chat", "bell")):
        return "communication"
    if any(k in haystack for k in ("play", "pause", "video", "music", "camera", "image", "volume", "microphone")):
        return "media"
    if any(k in haystack for k in ("chart", "briefcase", "building", "money", "dollar", "credit-card", "cart", "shop")):
        return "business"
    return "ui"


def build_fontawesome_catalog(icons_meta: dict, svg_map: dict, categories_map: dict | None = None) -> dict:
    """Constrói catálogo Font Awesome Free com vetores SVG embutidos."""
    icons = []
    for name in sorted(icons_meta.keys()):
        meta = icons_meta[name] or {}
        free_styles = [s for s in (meta.get("free") or []) if s in FA_STYLE_BITS]
        if not free_styles:
            continue

        vectors = {}
        mask = 0
        for style in free_styles:
            vec = svg_map.get((style, name))
            if vec:
                bit = FA_STYLE_BITS[style]
                mask |= bit
                vectors[str(bit)] = [vec[0], vec[1]]

        if mask == 0:
            continue

        label = meta.get("label") or name
        terms = (meta.get("search") or {}).get("terms") or []
        cat_code = _infer_fa_category(name, free_styles, terms, categories_map)
        tags = clean_tags(name.replace("-", "_"), [label] + list(terms))

        icons.append({
            "n": name,
            "l": label,
            "c": cat_code,
            "f": mask,
            "t": tags,
            "v": vectors,
        })

    return {
        "families": FA_FAMILIES,
        "categories": FA_CATEGORIES,
        "icons": icons,
    }


def _simple_title_to_slug(title: str) -> str:
    slug = title.lower()
    replacements = {"+": "plus", "&": "and", ".": "dot", "đ": "d", "ħ": "h", "ı": "i", "ĸ": "k", "ŀ": "l", "ł": "l", "ø": "o", "ß": "ss", "ŧ": "t"}
    for src, dst in replacements.items():
        slug = slug.replace(src, dst)
    slug = remove_accents(slug)
    return re.sub(r"[^a-z0-9]", "", slug)


def build_simple_icons_catalog(icons_list: list, svg_map: dict) -> dict:
    """Constrói catálogo Simple Icons com vetores 24x24 e cor oficial hex."""
    icons = []
    seen = set()
    for item in icons_list:
        title = item.get("title") or ""
        slug = item.get("slug") or _simple_title_to_slug(title)
        if not slug or slug in seen:
            continue
        vec = svg_map.get(slug)
        if not vec:
            continue
        seen.add(slug)
        hex_color = str(item.get("hex") or "").lstrip("#").upper()
        tags = clean_tags(slug, [title] + list(item.get("aliases", {}).get("aka", []) if isinstance(item.get("aliases"), dict) else []))
        icons.append({
            "n": slug,
            "l": title or slug,
            "c": "brands",
            "f": 1,
            "t": tags,
            "hex": hex_color,
            "d": vec[1],
        })

    icons.sort(key=lambda x: x["n"])
    return {
        "families": SIMPLE_FAMILIES,
        "categories": SIMPLE_CATEGORIES,
        "icons": icons,
    }


def build_material_default_vectors(svg_map: dict) -> dict:
    """Extrai mapa { icon_name: path_d } para vetores padrão Material Symbols Outlined."""
    vectors = {}
    for name in sorted(svg_map.keys()):
        vec = extract_svg_vector(svg_map[name])
        if vec:
            vectors[name] = vec[1]
    return vectors


def compute_family_mask(unsupported_families: list) -> int:
    """Calcula o bitmask de 8 bits das famílias suportadas pelo ícone."""
    unsupported = set(unsupported_families or [])
    return sum(f["bit"] for f in FAMILIES if f["name"] not in unsupported)


SYMBOLS_MASK = 7
CLASSIC_MASK = 248


def build_catalog(all_meta_icons: list, code_icons: list) -> dict:
    """Constrói a estrutura completa do catálogo com metadados de famílias e bitmask."""
    processed = {}

    # 1. Todos os ícones dos metadados do Google Fonts com suporte em pelo menos 1 família
    for item in all_meta_icons:
        name = item["name"]
        mask = compute_family_mask(item.get("unsupported_families", []))
        if mask <= 0:
            continue
        raw_cats = item.get("categories") or ["UI actions"]
        raw_cat = raw_cats[0]
        cat_code = RAW_CATEGORY_MAP.get(raw_cat, "ui")
        tags = clean_tags(name, item.get("tags", []))
        version = item.get("version")

        if name in processed:
            existing = processed[name]
            # Preserva a categoria do registro Material Symbols quando disponível
            if (mask & SYMBOLS_MASK) != 0 and (existing["f"] & SYMBOLS_MASK) == 0:
                existing["c"] = cat_code
            existing["t"] = " ".join(sorted(set(existing["t"].split()) | set(tags.split())))
            existing["f"] |= mask
            if (mask & CLASSIC_MASK) != 0 and version is not None:
                existing["v"] = int(version)
        else:
            entry = {
                "n": name,
                "c": cat_code,
                "t": tags,
                "f": mask,
            }
            if (mask & CLASSIC_MASK) != 0 and version is not None:
                entry["v"] = int(version)
            processed[name] = entry

    # 2. Ícones presentes no conjunto de codepoints (garante bit 1 = Material Symbols Outlined)
    for name in code_icons:
        if name in processed:
            processed[name]["f"] |= 1
        else:
            processed[name] = {
                "n": name,
                "c": "ui",
                "t": clean_tags(name, []),
                "f": 1,
            }

    sorted_icons = [processed[k] for k in sorted(processed.keys())]
    return {
        "families": FAMILIES,
        "categories": CATEGORIES,
        "icons": sorted_icons,
    }


def sync_material(workspace_root: Path):
    target_catalog_file = workspace_root / "js" / "material_icons_catalog.js"
    target_vectors_file = workspace_root / "js" / "material_vectors_default.js"

    print("1/3 Baixando metadados completos do Google Fonts...")
    raw_meta = fetch_url(METADATA_URL)
    json_start = raw_meta.find("{")
    meta_json = json.loads(raw_meta[json_start:])
    all_meta_icons = meta_json.get("icons", [])
    print(f"    -> {len(all_meta_icons)} registros recebidos da API do Google Fonts.")

    print("2/3 Baixando mapa de codepoints oficial da fonte variável...")
    raw_codes = fetch_url(CODEPOINTS_URL)
    code_icons = [line.split()[0] for line in raw_codes.splitlines() if line.strip()]
    print(f"    -> {len(code_icons)} glifos na fonte MaterialSymbolsOutlined.")

    catalog_data = build_catalog(all_meta_icons, code_icons)
    sorted_icons = catalog_data["icons"]
    cat_distribution = Counter(icon["c"] for icon in sorted_icons)

    print("3/3 Gravando catálogo em js/material_icons_catalog.js...")
    js_content = "const MATERIAL_ICONS_CATALOG = " + json.dumps(catalog_data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    target_catalog_file.write_text(js_content, encoding="utf-8")

    print("    Baixando vetores padrão Material Symbols Outlined (wght=300)...")
    npm_meta = json.loads(fetch_url("https://registry.npmjs.org/@material-symbols/svg-300/latest"))
    tarball_url = npm_meta["dist"]["tarball"]
    tgz_bytes = fetch_bytes(tarball_url)
    svg_map = {}
    with tarfile.open(fileobj=io.BytesIO(tgz_bytes), mode="r:gz") as tf:
        for member in tf.getmembers():
            if member.isfile() and member.name.startswith("package/outlined/") and member.name.endswith(".svg"):
                stem = Path(member.name).stem
                if "-" in stem and stem.endswith("-fill"):
                    continue
                f = tf.extractfile(member)
                if f:
                    svg_map[stem] = f.read().decode("utf-8", errors="ignore")
    vectors_data = build_material_default_vectors(svg_map)
    target_vectors_file.write_text(
        "const MATERIAL_VECTORS_DEFAULT = " + json.dumps(vectors_data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"    -> {len(vectors_data)} vetores padrão salvos em js/material_vectors_default.js ({target_vectors_file.stat().st_size / 1024:.1f} KB).")

    file_size_kb = target_catalog_file.stat().st_size / 1024
    print("------------------------------------------------------------")
    print(f"Sucesso! Material atualizado com {len(sorted_icons)} ícones ({file_size_kb:.1f} KB)!")
    for fam in FAMILIES:
        fam_count = sum(1 for icon in sorted_icons if icon["f"] & fam["bit"])
        print(f"  - {fam['name'].ljust(28)} (bit {str(fam['bit']).rjust(3)}): {fam_count} ícones")
    for cat_code, count in cat_distribution.most_common():
        cat_label = CATEGORIES.get(cat_code, cat_code)
        print(f"  - {cat_label.ljust(12)} ({cat_code}): {count} ícones")


def sync_fontawesome(workspace_root: Path):
    target_file = workspace_root / "js" / "fontawesome_catalog.js"
    print("Baixando Font Awesome Free (6.x) do GitHub...")
    zip_bytes = fetch_bytes("https://github.com/FortAwesome/Font-Awesome/archive/refs/heads/6.x.zip")
    icons_meta = {}
    svg_map = {}
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        for name in zf.namelist():
            if name.endswith("/metadata/icons.json"):
                icons_meta = json.loads(zf.read(name).decode("utf-8"))
            elif "/svgs/" in name and name.endswith(".svg"):
                parts = name.split("/svgs/", 1)[1].split("/")
                if len(parts) == 2 and parts[0] in FA_STYLE_BITS:
                    style, filename = parts[0], parts[1]
                    icon_name = Path(filename).stem
                    vec = extract_svg_vector(zf.read(name).decode("utf-8", errors="ignore"))
                    if vec:
                        svg_map[(style, icon_name)] = vec

    catalog_data = build_fontawesome_catalog(icons_meta, svg_map)
    target_file.write_text(
        "const FONTAWESOME_CATALOG = " + json.dumps(catalog_data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Sucesso! Font Awesome Free salvo com {len(catalog_data['icons'])} ícones ({target_file.stat().st_size / 1024:.1f} KB).")


def sync_simple_icons(workspace_root: Path):
    target_file = workspace_root / "js" / "simple_icons_catalog.js"
    print("Baixando Simple Icons do GitHub...")
    zip_bytes = fetch_bytes("https://github.com/simple-icons/simple-icons/archive/refs/heads/develop.zip")
    icons_list = []
    svg_map = {}
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        for name in zf.namelist():
            if name.endswith("/data/simple-icons.json") or name.endswith("/_data/simple-icons.json"):
                icons_list = json.loads(zf.read(name).decode("utf-8"))
                if isinstance(icons_list, dict) and "icons" in icons_list:
                    icons_list = icons_list["icons"]
            elif "/icons/" in name and name.endswith(".svg"):
                slug = Path(name).stem
                vec = extract_svg_vector(zf.read(name).decode("utf-8", errors="ignore"))
                if vec:
                    svg_map[slug] = vec

    catalog_data = build_simple_icons_catalog(icons_list, svg_map)
    target_file.write_text(
        "const SIMPLE_ICONS_CATALOG = " + json.dumps(catalog_data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Sucesso! Simple Icons salvo com {len(catalog_data['icons'])} ícones ({target_file.stat().st_size / 1024:.1f} KB).")


def main():
    parser = argparse.ArgumentParser(description="Sincronizador de catálogos WETH Icon Studio")
    parser.add_argument("--provider", choices=["material", "fontawesome", "simple", "all"], default="all")
    args = parser.parse_args()

    workspace_root = Path(__file__).resolve().parent.parent
    print("============================================================")
    print(" Sincronizador de Ícones WETH — Multi-Provedor")
    print("============================================================")

    if args.provider in ("material", "all"):
        sync_material(workspace_root)
    if args.provider in ("fontawesome", "all"):
        sync_fontawesome(workspace_root)
    if args.provider in ("simple", "all"):
        sync_simple_icons(workspace_root)
    print("============================================================")


if __name__ == "__main__":
    main()

