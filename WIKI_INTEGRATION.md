# Wiki integration — source-backed mechanics foundation
Date: 2026-12-13

## Source snapshot
Update 2026-12-13. The description below covers the original integration. Licensed page bodies and targeted records now live under wiki/ with terms in wiki/NOTICE.md. The XML remains private.

User supplied MediaWiki export Idle+Obelisk+Miner+Wiki-20261213063140.xml.
SHA-256: 31bd45d95fe2246f53aaeb7793b3e882d9e46d764aa8dacd3118dc562f03c696.
Parsed with Python ElementTree: 2,148,270 bytes; 479 pages with nonempty revision text (354 main namespace, 95 templates, 25 Lua modules, five Calculator pages). 105 redirects. 529 literal CostTable invocations (not 529 unique or validated upgrades). The source XML remains in the project; this repository contains selected derived data and revision links, not a republication of contributor metadata or the raw wiki. No private account export published.

## First executable integration
- wiki-mechanics.js: pinned page revision IDs, independent craft expectation, nested floor proc expectation, 86 raw displayed recipe labels, generic linear/exponential CostTable recurrence with explicit rounding/caps/price and scaling overrides, selected Obelisk and contract cost specifications, offline factors and capped simulated hours.
- production-model.js now calls the shared craft expectation. Existing candidate opt-in and previous clamp for exported percentages are retained; over-100% semantics, actual ore rounding and global bar output stacking still need validation.
- wiki-mechanics.test.mjs cross-checks all 86 workbook recipe costs against the displayed wiki labels, including a spelling discrepancy (Cyrogem versus Cryogem) and case differences. 32 k-abbreviated values agree at displayed precision only; not proof of exact unrounded game values.
- 214 new assertions plus 30 existing production/inference assertions passed in JavaScript using transformed imports. Reproduce with node --experimental-default-type=module wiki-mechanics.test.mjs, production-model.test.mjs and rate-inference.test.mjs. Native Node/browser execution and live Pages deployment not tested in this session.

## Evidence versus active simulator
| Topic | Source | What is still missing |
|---|---|---|
| Craft proc EV | Craft rev 29052 | Game-observed calibration; rounding and chances beyond 100%; inventory accounting |
| Floor proc nesting / clear cap | Floors rev 35180 | Actual clear time per floor, world-specific debuffs, active choices |
| Upgrade pricing | Module:CostTable rev 30599; Contracts rev 30728; Workshop/Costs rev 34964 | Extract all parameter records, resolve dynamic caps, currency overrides, custom expressions, actual discounts, save mappings |
| Obelisk | Obelisk rev 34089; Stats/Pickaxe rev 29802 | Current armor/remaining HP, attacks/crit distribution, cooldown timing, persistent multi-fight search |
| Offline | Offline rev 31039 | Convert real hours to simulated hours correctly; cap across sessions; reconcile source-specific acquisition |
| Export mapping | Guides/Working With ExportStats rev 35366 | Full typed mapping, array index definitions, game version compatibility |
| Stat graph | Stats/Crafting rev 30815; Stats/Ore rev 34923; Stats/Pickaxe rev 29802; Skill-Tree/data.json rev 34952 | Extract and validate links, distinguish stacking operators, avoid double counting |

Permanent revision links use https://shminer.miraheze.org/wiki/Special:PermanentLink/<revision-id>.

## Conflicts requiring review, not silent fixes
1. Obelisk base table uses level 1 armor 5, level 2 override 28, level 61 armor override 64.2e27 and health override 2.026e33; prose uses analytical equations with round while the CostTable module defaults to floor. The level 61 analytical armor is about 6.41513e28, table 6.42e28. Both variants are retained; do not call either game-verified or silently substitute the active goal.
2. Workshop pickaxe damage prices: wiki CostTable scales raw base 60/50/40 by 1.3 and floors each price by default. Existing baseline uses difference of rounded cumulative costs; these are not identical in general. Reconcile with in-game values before switching.
3. Offline wiki says simulated gameplay is capped at 12 hours, 24 with Founder; Ore 0.92, Transmuter bars 0.92 squared, veins and stars 0.85, stars additionally divided by five when not followed/wished. Ordinary crafting is not offline bar production. Do not treat real hours as game hours or apply these to every unrelated rate.
4. Current floor is the floor occupied at export, not highest floor reached (ExportStats guide). Obelisk-level semantics still require testing. Do not infer maximum floor from ore possession alone.

## Architecture for the next increment
Separate immutable source facts (page revision, table/template arguments, stat links) from normalized definitions and account state. Each mechanic has a stable ID, resource inputs and outputs, required stats, level/cap/unlock constraints, equation, units, rounding, evidence status and tests. Each upgrade has a price vector, prerequisite predicates and effect edges to stats. Each activity has a mode-specific resource rate vector and constraints. Resolve derived stats from a dependency graph after every state transition; time advancement accounts for real versus simulated time and active availability. Never execute arbitrary wiki formula strings.

Build extraction/indexing next, including nested templates and raw arguments, then normalize one complete vertical slice: mining -> ore -> craft -> bar -> workshop/regular upgrade -> damage -> mining. Test a simulated purchase against a real before/after save before broadening to other mechanics. Existing browser UI remains in place. New pricing, floor and offline functions are isolated reference primitives and not wired into the search yet.
