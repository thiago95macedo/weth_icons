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


if __name__ == "__main__":
    unittest.main()
