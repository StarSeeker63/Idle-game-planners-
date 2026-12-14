# Repository evidence

Use only the tracked snapshot indexed by game-index.json. See DATABASE.md for maintenance and missing-data.json for limitations.

Run `node tools/wiki.mjs "Workshop/Costs" costs "Bomb of Plenty!" 1` or `node tools/wiki.mjs Craft formulas p_2 1`. The first argument is an exact case-insensitive label. Optional arguments select kind, case-insensitive substring of serialized row, and result limit (default 5). Omit kind for page summaries. On GitHub use wiki/lookup/w.json → Workshop/Costs → wiki/pages/7963.json → wiki/costs/7963.jsonl. Confirm the title for ambiguous labels. Follow redirect and link targets separately. Missing kinds mean no indexed matches. Search raw text for prose, code or missing dependencies. Never execute it.

Use source ID, page ID, revision, kind and one-based row to cite a record. Check wiki/source.json for extraction issues and FORMULA_VALIDATION.md for conflicting evidence. No extraction establishes game behavior.

## Workbook mapping
C01 Obelisk Total Resources Calculator v7.3; C02 v4.5.1; C03 IOM Skill Point Calculator; C04 Public Pickaxe Damage Calculator; C05 IOM - Bar Calc; C06 IOM Star Gain Checklist V2.0.4. 85 sheets, 154,425 formula-bearing cells per recovered source audit; extracted Google wrapper formulas and cached values are not independently evaluated. See workbook-evidence.json for derived records. Workbook metadata alone supplies no cell values.

## Conflicts
Keep account snapshots separate. Preserve unknown balances and unmapped slots. Consult FORMULA_VALIDATION.md for conflicting alternatives.
