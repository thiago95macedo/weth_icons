import unittest
from scripts.sync_catalog import (
    compute_family_mask,
    build_catalog,
    FAMILIES,
    extract_svg_vector,
    build_fontawesome_catalog,
    build_simple_icons_catalog,
    build_material_default_vectors,
)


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

    def test_build_catalog_merges_duplicate_records_and_classic_version(self):
        meta = [
            # Registro Material Symbols (sem famílias clássicas)
            {
                "name": "search",
                "version": 18,
                "categories": ["UI actions"],
                "tags": ["find", "magnifier"],
                "unsupported_families": [
                    "Material Icons",
                    "Material Icons Outlined",
                    "Material Icons Round",
                    "Material Icons Sharp",
                    "Material Icons Two Tone",
                ],
            },
            # Registro clássico duplicado para o mesmo ícone (ordem: Symbols antes, Classic depois)
            {
                "name": "search",
                "version": 12,
                "categories": ["Actions"],
                "tags": ["lookup"],
                "unsupported_families": [
                    "Material Symbols Outlined",
                    "Material Symbols Rounded",
                    "Material Symbols Sharp",
                ],
            },
            # Ordem inversa: Classic antes, Symbols depois
            {
                "name": "settings",
                "version": 9,
                "categories": ["Actions"],
                "tags": ["gear"],
                "unsupported_families": [
                    "Material Symbols Outlined",
                    "Material Symbols Rounded",
                    "Material Symbols Sharp",
                    "Material Icons Two Tone",
                ],
            },
            {
                "name": "settings",
                "version": 20,
                "categories": ["UI actions"],
                "tags": ["cog"],
                "unsupported_families": [
                    "Material Icons",
                    "Material Icons Outlined",
                    "Material Icons Round",
                    "Material Icons Sharp",
                    "Material Icons Two Tone",
                ],
            },
            # Ícone apenas Symbols não deve gravar "v"
            {
                "name": "symbols_only",
                "version": 5,
                "categories": ["Home"],
                "tags": [],
                "unsupported_families": [
                    "Material Icons",
                    "Material Icons Outlined",
                    "Material Icons Round",
                    "Material Icons Sharp",
                    "Material Icons Two Tone",
                ],
            },
            # Ícone apenas clássico no metadata, mas presente em code_icons
            {
                "name": "classic_plus_codepoint",
                "version": 4,
                "categories": ["Actions"],
                "tags": [],
                "unsupported_families": [
                    "Material Symbols Outlined",
                    "Material Symbols Rounded",
                    "Material Symbols Sharp",
                ],
            },
        ]
        catalog = build_catalog(meta, ["classic_plus_codepoint"])
        by_name = {i["n"]: i for i in catalog["icons"]}

        # Bitmask mesclado (7 | 248 = 255), categoria Symbols ("ui"), tags mescladas, v do clássico (12)
        self.assertEqual(by_name["search"]["f"], 255)
        self.assertEqual(by_name["search"]["c"], "ui")
        self.assertEqual(by_name["search"]["v"], 12)
        self.assertIn("find", by_name["search"]["t"])
        self.assertIn("lookup", by_name["search"]["t"])

        # Ordem inversa: categoria Symbols ("ui") preservada, v do clássico (9), f = 7 | (248 - 128) = 127
        self.assertEqual(by_name["settings"]["f"], 127)
        self.assertEqual(by_name["settings"]["c"], "ui")
        self.assertEqual(by_name["settings"]["v"], 9)
        self.assertIn("gear", by_name["settings"]["t"])
        self.assertIn("cog", by_name["settings"]["t"])

        # Ícone apenas Symbols não inclui campo "v"
        self.assertNotIn("v", by_name["symbols_only"])

        # code_icons faz OR com bit 1 no registro existente
        self.assertEqual(by_name["classic_plus_codepoint"]["f"], 248 | 1)
        self.assertEqual(by_name["classic_plus_codepoint"]["v"], 4)

    def test_extract_svg_vector_parses_viewbox_and_path(self):
        svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512"><path d="M10 10L20 20Z"/></svg>'
        result = extract_svg_vector(svg)
        self.assertEqual(result, ("0 0 576 512", "M10 10L20 20Z"))

    def test_build_fontawesome_catalog_filters_free_styles_only(self):
        icons_meta = {
            "house": {
                "label": "House",
                "styles": ["solid", "duotone"],
                "free": ["solid"],
                "search": {"terms": ["home", "building"]},
            },
            "github": {
                "label": "GitHub",
                "styles": ["brands"],
                "free": ["brands"],
                "search": {"terms": ["git", "code"]},
            },
            "pro_only": {
                "label": "Pro Only",
                "styles": ["duotone"],
                "free": [],
                "search": {"terms": []},
            },
        }
        svg_map = {
            ("solid", "house"): ("0 0 576 512", "M575.8 255.5Z"),
            ("brands", "github"): ("0 0 496 512", "M165.9 397.4Z"),
        }
        catalog = build_fontawesome_catalog(icons_meta, svg_map)
        self.assertEqual([f["id"] for f in catalog["families"]], ["fa-solid", "fa-regular", "fa-brands"])
        by_name = {i["n"]: i for i in catalog["icons"]}
        self.assertIn("house", by_name)
        self.assertEqual(by_name["house"]["f"], 1)
        self.assertEqual(by_name["house"]["v"]["1"], ["0 0 576 512", "M575.8 255.5Z"])
        self.assertIn("github", by_name)
        self.assertEqual(by_name["github"]["f"], 4)
        self.assertEqual(by_name["github"]["c"], "brands")
        self.assertNotIn("pro_only", by_name)

    def test_build_simple_icons_catalog_includes_hex_and_path(self):
        icons_list = [
            {"title": "GitHub", "slug": "github", "hex": "181717"},
            {"title": "Google Cloud", "slug": "googlecloud", "hex": "4285F4"},
        ]
        svg_map = {
            "github": ("0 0 24 24", "M12 .297cZ"),
            "googlecloud": ("0 0 24 24", "M12.1 2.1Z"),
        }
        catalog = build_simple_icons_catalog(icons_list, svg_map)
        self.assertEqual(catalog["categories"], {"brands": "Marcas"})
        by_name = {i["n"]: i for i in catalog["icons"]}
        self.assertEqual(by_name["github"]["hex"], "181717")
        self.assertEqual(by_name["github"]["d"], "M12 .297cZ")
        self.assertEqual(by_name["github"]["l"], "GitHub")
        self.assertEqual(by_name["googlecloud"]["hex"], "4285F4")

    def test_build_material_default_vectors_extracts_paths(self):
        svg_map = {
            "home": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="M160-120Z"/></svg>',
            "broken": '<svg></svg>',
        }
        vectors = build_material_default_vectors(svg_map)
        self.assertEqual(vectors, {"home": "M160-120Z"})


if __name__ == "__main__":
    unittest.main()
