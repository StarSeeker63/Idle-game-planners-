# Phase 1 evidence catalog

Read game-index.json first. For a known page use tools/wiki.mjs or its single letter bucket, then the page JSON and only the indicated rows. For cross-page searches use Node 22+ from the repository root. Queries use case-insensitive substrings and return ten matches by default. Record IDs are exact.

```sh
node tools/catalog.mjs mechanic Fishing
node tools/catalog.mjs upgrade "Bomb of Plenty!" 2
node tools/catalog.mjs record costs:7963:1
node tools/catalog.mjs record skill:1
node tools/catalog.mjs dependency skill:0
node tools/catalog.mjs effect "Crit Chance"
node tools/catalog.mjs resource "Copper Bar" 3
node tools/catalog.mjs formula p_2 1
node tools/catalog.mjs save current_floor
node tools/catalog.mjs source C05
node tools/catalog.mjs status simulation=partial
node tools/catalog.mjs status validation=unknown 5
node tools/catalog.mjs asset Copper 1
node tools/catalog.mjs link Workshop 1
```

For a browser, read the same static JSON files. Resolve a page ID through wiki/pages/{id}.json and its revision URL. A row ID is kind:page:ordinal, one-based within the pinned wiki snapshot. Include the source ID and revision when persisting a citation. Row order may change on refresh. For example costs:7963:1 gives raw cap, scaling and the currency vector. Preserve named overrides and raw strings. Formula searches cover explicit math and cost expressions. For prose, templates and scripts inspect the inert page body. Never run source expressions. See FORMULA_VALIDATION.md for unresolved model conflicts.

## Relationships and scope

- Skill IDs come from page 9931 rev 34952. Read its defaults and data or query by ID. The catalog applies the documented cap default, retains raw effects, costs and Obelisk requirements, and resolves parent names. The self-parent of ID 0 remains explicit with a null edge. Dependency queries give children. Export guide 9167 rev 35366 lines 607–677 supplies candidate slots. IDs 6, 18 and 68 differ in spelling or spacing. Search either label. Preserve both versions.
- Resource queries combine C05 ore/floor membership with wiki currency references. Ore IDs and floor numbers are local to floor-economy.js. Keep bar and ore inventories separate. Follow production-model.js recipes and craftYield for consumption and production, farm-routing.js for acquisition and optimizer-core.js for spending. No implied dependency follows from a wiki link or matching name.
- save-schema.json projects D02 field name to [type, prior module]. Module is a routing hint. Only inspectExport and actual consumers establish implementation. Missing fields, slots, balances, costs and effects remain unknown. No player values are included.
- coverage.json groups all nonredirect main namespace pages by top-level title, plus related stat pages, worksheet candidates, save modules and planning topics. Groups include references and overlap. Counts are indexed rows, not unique upgrades. Topic IDs encode the group name. Use page IDs across renames. Some workbook associations use matching sheet names only. Consult workbooks.json for the full list.
- Each axis independently allows unknown, partial, complete or not-applicable. Partial indicates some evidence or code, never exhaustive support. Source includes private metadata. Extraction includes page bodies or private extracts. Normalization includes typed fields. Formula includes model primitives. Cost includes raw tables. Dependency covers skill edges and floor/recipe relations. Save includes field routing. Simulation includes isolated functions. Optimization covers bounded planner paths. Website includes display-only tabs. Implementation tags are conservative manual classifications of main, excluding simulator-p5. Validation is gameplay accuracy and stays unknown for mechanics. Reference-only topics have no validation target. Unknown also covers unreviewed data. No coverage percentage follows from these counts.
- Fishing rev 34993 opens the first Aquarium table at line 357 and switches tabs at 395 before closing it. Keep the parser warning. Do not infer missing rows. All wiki-derived indexes and mappings retain [wiki attribution and CC BY-NC-SA terms](wiki/NOTICE.md). Asset references confer no redistribution rights.

## Maintenance

Run `node tools/catalog.mjs build` then `node --test`. Refresh the pinned wiki through SOURCE_GUIDE.md first if needed. Review IDs, labels, conflicts, classifications and rights before changing a snapshot. The existing JSON shards support direct reads without a server or a second maintained SQL copy. The private SQLite index remains optional.

Drive retains the indexed wiki ZIP including original XML and the Core ZIP including source_register.json, extracted/C01–C06/{cells,formulas}.jsonl, workbook metadata, research, assets and original workbooks. The two media packs, icon catalogs, private save and export coverage remain on Drive. W01 and W02 are image listing requests, unrelated to the XML identifier. The older local-only 0ca70ee index remains unavailable. The GitHub wiki tree supersedes the reconstructed local duplicate.

Use existing private extracts first. Look up the C ID and sheet in workbooks.json, then filter the corresponding private JSONL by sheet and cell. Counts include formula cells with cached values in both columns. Never evaluate them. For a deliberate refresh, put C01.xlsx through C06.xlsx outside Git. Run `python tools/workbooks.py PRIVATE_FOLDER` to write private cell JSONL there and emit only hashes and sheet counts to stdout. Use a fresh folder to avoid overwriting extracts. Run `python tools/save_schema.py PRIVATE_CORE_ZIP` to emit D02 schema only. Review outputs privately before replacing workbooks.json or save-schema.json. No private files are required for normal tests. Keep project and database histories on Drive and out of routine retrieval.
