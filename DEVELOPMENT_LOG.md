# Development log

## 2026-12-12: Repository inventory and first incremental update

Repository: StarSeeker63/Idle-game-planners-, default branch main.

### Verified repository inventory
- `index.html` (51,924 bytes before update): existing Obelisk Optimizer v0.4.2, spreadsheet-audited damage model. Includes EXPORTSTATS JSON import, resource inputs, upgrade setup, ranked marginal log damage/hour, projection and illustrative combat tools, optional local artwork pack, local browser storage. Existing code explicitly warns that it is not a full economy or verified fight simulator.
- `PROJECT_BASELINE.md`: confirmed design and continuity requirements.
- `README.md`: minimal title.
- Full recursive Git tree returned exactly these three files; no separate source modules or workbook files in GitHub at this checkpoint.

### Changes committed
- Updated `index.html` with daily average active hours, unattended running hours, and automatically calculated offline hours.
- Inputs validate against 24 hours/day and persist in localStorage under `obeliskDailyScheduleV1`.
- Clearly warns these schedule settings are NOT yet connected to the damage ranking or full-economy optimizer.
- Preserved the existing v0.4.2 calculation code and other features.

### Testing / caveats
- Source changes committed, but no browser execution or save-based regression testing completed in this session.
- The repository's existing calculations were inspected, not independently validated.
- Full resource-production, farming, prestige, and multi-step goal optimizer remain unimplemented.
- Next: locate master reference and original workbooks in Project sources; audit existing formulas and import mappings; establish save-based regression fixtures; connect production and schedule model.

### Continuity
Start from `index.html`, `PROJECT_BASELINE.md`, and this log. Do not restart the UI or claim that new schedule inputs already affect optimization.

## 2026-12-12: Schedule-aware search integration

- Actual phase-aware affordability and accrual now drive each search transition; startHour is position within a repeating active -> unattended -> offline cycle, default 0. Elapsed time advances phase. Whole cycles can be skipped. Costs may depend on state. Missing tracked balances/rates are rejected, not coerced to zero.
- 15 deterministic synthetic test groups passed in JavaScript execution before commit (JSON clone shim for test runtime; fixtures are plain JSON data). Re-run with `node --experimental-default-type=module optimizer-core.test.mjs`. The comparison used the same engine transitions for positive marginal log-damage/hour greedy and beam search: 20 versus 9 hours (55% shorter). This is a toy scenario, not a game ETA or direct invocation of the legacy UI simulator.
- Existing UI, artwork and formulas unchanged. The smoke-test panel uses the new engine automatically; legacy damage rankings remain separate. The contiguous-block order and purchases being allowed in any mode are explicit modeling assumptions, not verified game mechanics. Real save adapters, formula validation, purchase eligibility by mode, browser regression and broader benchmarking remain pending. Beam search is bounded, not proof of optimality.

- Follow-up: added a persisted current-cycle-hour input to the existing schedule panel and passed it to the synthetic search. Both inline scripts passed JavaScript syntax checks; interactive browser execution remains unverified. Existing saved schedules migrate with startHour=0. No changes to game artwork or damage rankings.

## 2026-12-12: Save adapter and candidate formula primitives

- Added game-model.js and 10 passing test groups, including an actual D01-derived fixture and a synthetic rate scenario through the schedule search. Verified the full D01 export round-trip without publishing it. Candidate formulas are explicitly gated; no real production ETA claimed.
- F01/F02/F04/F05 and existing baseline CP/workshop costs implemented as documented in FORMULA_VALIDATION.md. The original calculator workbook could not be retrieved directly in this session, so prices are baseline reproductions rather than independently audited workbook values. No changes to existing UI, artwork, or ranking behavior. Next: connect user-supplied rates and eligible upgrades to experimental UI, validate workbook prices and mode-specific purchase rules, run browser regressions.

## 2026-12-12: Interactive account search (v0.5.0)

- Added planner-search.js: takes the current imported account, eligible upgrade rows, known resource balances, and explicit active/unattended/offline net hourly rates. Unknown or unsupported rows are excluded with reasons; known maxed and disabled rows are skipped. Source-candidate and scenario assumptions require explicit opt-in. Existing audited cost models and shared additive pools are applied in search transitions; manual measured rows or missing cost growth are one-purchase only. No changes to imported account or legacy rankings.
- Optimizer core supports active-only purchases and a maximum elapsed-time horizon. Account search compares bounded beam search with gain-per-hour greedy over the same actions, rates, schedule, horizon and purchase depth. This is not a direct comparison with the original sequential-farming UI forecast. Both strategies can fail to find a path; beam is not proven optimal.
- Plan now exposes the schedule, target/horizon-based optimizer, search depth/width, exclusion details, and purchase tables with costs, elapsed time and damage. Resources has expandable per-mode rates, persisted with existing Save settings. Legacy sustained-rate input remains separate. Results are invalidated on input changes.
- Executed the new adapter regression assertions and all 15 existing core test groups in JavaScript using a JSON clone shim and transformed module imports; both inline UI scripts parsed successfully. Re-fetched committed HTML and checked integration anchors. Native Node test execution, real browser interaction and GitHub Pages deployment have not been verified in this session.
- Explicit limitations: constant simultaneous net rates supplied by player, contiguous daily schedule, manual purchases during active play only, no automatic production feedback, farming route optimization, inventory caps, prestige or dynamic unlock progression. Calculator-derived prices are not independently validated against current game. Do not treat partial scenario results as comprehensive real-game recommendations.

## 2026-12-12: Selected farming sources and Void Drone extension

- Experimental search defaults unselected production sources to zero, not unknown inventory balances. Each currency has a farming switch plus a separate optional Void Drone-derived net income switch. Enabled sources require explicit rates for nonzero-duration schedule modes. Existing explicit experimental rates imply farming unless explicitly switched off. Source selections and values use existing browser-local resource persistence.
- Void Drone rates are additive measured/scenario inputs in the resource's own units per real hour, not an automatic portal model. Avoid double counting and do not assume offline operation, fuel availability, or conversion rates. The recovered contract/bar research identifies Void Drone as a possible source of earlier ores from higher floors; exact output rules and floor-dependent rates remain to be validated. Dynamic farming route selection remains pending.
- All 27 adapter assertions passed in JavaScript with transformed imports and JSON clone shim, including stock-only spending, unknown balance rejection, missing selected rates, and additive/standalone Void Drone income. Both inline HTML scripts parsed. Live browser and deployment remain unverified.

## 2026-12-12: Functional Mining/Crafting and acquisition navigation

- Added production-model.js with source-candidate crafting expectation (exported craft chances, free-craft probability, bar output and cost multipliers), seven wiki-sourced base recipe costs and natural floor ranges, and per-mode ore/bar-equivalent projections using observed real-minute clears and effective ore yield. Sources: recovered master reference F02/F03, https://gameutils.app/idle-obelisk-miner/ore-bar-income and https://obeliskminer.fandom.com/wiki/Craft. No automatic floor multiplier normalization or inferred card ownership. Extra Void ore and direct Transmuter bars are separate optional scenario inputs; avoid double counting.
- Mining and Crafting expose a shared two-floor scenario calculator, expected output and time until enough materials for an active purchase. Candidate rates may be transferred explicitly into Resources; the separate Void income switch for that currency is disabled on transfer to avoid double counting. These are bar-equivalent rates including ore that must be crafted at the next active purchase, not claims of offline crafting. No resource consumption by other goals, crafting delay, fuel/charge limits, dynamic switching or automatic floor ranking yet. Other selected rates must be simultaneously achievable.
- Multi-step purchase rows now link to their relevant mechanic tab, with purchase-cost detail and links to prefill a material target in Mining. This is a first step toward summary-first navigation; the legacy Plan UI is retained. Acquisition details are based on the selected future purchase, while the calculator uses current account balances.
- 13 production assertions passed in JavaScript with transformed imports and JSON clone shim, including an export-derived crafting example; inline HTML scripts parsed. Live browser interaction and GitHub Pages deployment still unverified. Base recipe and production formulas have community-source evidence, not current-version in-game measurements.

## 2026-12-12: Isolated preloaded demo sandbox

- Added demo.html as a copy of the planner UI sharing the current engine modules. Uses an explicitly fictional account, sample resource inventories, income rates and manual prices rather than publishing the user's export. Demo storage keys are separate from the main planner for account, schedule and icons. Reset demo restores the initial scenario; main index.html unchanged.
- Initial target 1.35e12 damage from 1e12, 48-hour horizon, 2 active / 6 unattended / 16 offline hours. Automatically runs both strategies on load and recalculates after input changes (toggleable). Mining/Crafting starts with two filled example floor scenarios and an optional rate transfer. All inputs remain editable.
- Executed the exact demo seed and account optimizer in JavaScript with transformed imports and JSON clone shim: beam reached target at 24h, greedy at 24.583333h; increasing Gem starting balance from 40 to 1000 changed beam completion to 0h. Lowering target to 1.05e12 also changed result to 0h. Both production scenarios returned finite different ETAs (1.22781h and 0.841927h). Both inline scripts parsed; re-fetch confirmed demo storage isolation and main index unchanged. Live browser and Pages deployment not verified. These are synthetic test results, not game predictions.

## 2026-12-12: Time-first design and export-driven rates

- User design direction: all acquisitions normalized to real elapsed time; derive rates from export + static game data, ask for minimal missing facts (card rarity, floor/strategy, balances), avoid timing entire farming runs. Independent income accumulates concurrently; competing mining strategies must be scheduled rather than summing hypothetical best rates. Next-Obelisk goal and adaptive longer-term lookahead should become automatic, with internal bounded search and explicit unreachable states.
- Added rate-inference.js: source-candidate fixed-floor ordinary mining rate from exported game speed, ore count/income, capped triple-rock chance, nested rainbow/galactic/prismatic floor expectations, golden floor and ore variants. Explicit target ore share, card multiplier, and fraction of reported 48 clears/game-minute cap are required. Current export floor/buff modifiers retained; do not use on different floors without normalizing. No Void portal or bomb model yet. Crafting converts to bar equivalents; not automatic offline crafting. Source https://gameutils.app/idle-obelisk-miner/glossary. Developer added optional resource-popup gains per second/minute/hour: https://idleobeliskminer.com/patchnotes/newevent; use as validation/fallback, not a mandatory measured run.
- 17 rate-inference assertions passed with transformed imports. New functions are not yet wired into browser UI or search; no game-observed calibration. Need floor composition/modifier lookup, mode-specific throughput prediction, passive resource rates, fuel/bomb constraints and shared activity switching. No main or demo UI changes in this increment.


## 2026-12-12: Integrated progression goals, floor economy and simplified planner

- Recovered all 132 floor ore-pair entries and 86 base recipes from the Bar Calc workbook, including documented floor modifiers. Added `floor-economy.js` with accessible versus unreached floor projections, expected ordinary ore and bar-equivalent production, optional card corrections and candidate Void portal conversion. Account export plus highest unlocked floor and any unavailable multipliers drive the estimates; capped clearing is an explicitly selected assumption, not a verified clearing-speed model. Missing cards may be explicitly estimated as 1x. Unreached floors can be compared but never enter executable routes without push-time data. Sources: recovered Bar Calc Floors A:J and Ore Stats A:E; https://gameutils.app/idle-obelisk-miner/glossary ; https://gameutils.app/idle-obelisk-miner/ore-bar-income .
- Added mutually exclusive floor routing to the search. Ores on one floor accrue together, background rates are kept separate, and floor switches and purchases require active play. No arbitrary minimum rate; positive slow rates can be selected when useful. Dominated routes are removed only over the modeled resource vector. Routing remains a bounded heuristic; no invented floor-unlock/push time, fuel burn, combat clearing time or crafting time.
- Added next-Obelisk objective from the exported level (+1 by default, override available) and source-backed rounded base-armor table, levels 1–60. Optional remaining HP provides an expected one-fight damage threshold under candidate crit/attack assumptions. Without HP the target is the armor breakpoint, not a victory claim. Wiki confirms damage persists across fights; actual multi-fight optimization and automatic remaining-health lookup remain pending. Source: https://obeliskminer.fandom.com/wiki/Obelisk .
- Added Triple Craft Chance and 10x Craft Chance contract upgrades as source candidates, using C01 Contracts D8/D16 and n rows 4/12, 41/49, 111/119. The search updates crafting production after these purchases even when immediate damage gain is zero. Other production upgrades and automatic passive-currency generation remain unimplemented.
- No mandatory time horizon; bounded depth/beam search and greedy benchmark are internal diagnostics. Choose the fastest feasible sequence found, not beam by default. A second, fixed-unlock milestone comparison evaluates whether investing earlier could save time compared with completing the first objective's recommended path. It does not simulate later unlocks, prestige, combat or full future progression.
- Plan tab now shows objective and recommended purchases with linked mechanic acquisition details. Mining/Crafting ranks accessible and potential unreached floors separately; the previous measured-rate calculator, legacy forecast, search controls, and greedy comparator remain accessible as diagnostics. Account details and resources hold missing inputs, including highest floor, optional card corrections and play preferences. Both main and isolated fictional demo updated; no personal export published.
- Regression run: 15 core test cases, 10 game-model cases, and 107 assertions across eight additional suites passed (13 production, 17 inference, 22 floor, 9 routing, 27 adapter, 8 objective integration, 4 production reinvestment, 7 milestone). Both pages' inline scripts parsed and static HTML IDs were unique. Actual seeded demo: 35 accessible and 7 unreached floors, 11 eligible purchases, modeled goal reached in 0.0203072611 h; changing starting gems to 1,000 gave a zero-wait path. This is synthetic behavior, not a real-game prediction. The farther objective was not reached in the demo's bounded lookahead.
- Remaining limitations: current-version game validation and full browser/Pages verification not performed (container cannot resolve GitHub). Need health data and level semantics validation, floor damage/clear-speed and pushing, actual resource inventories, more card/temporary-buff and fuel/bomb models, production formulas and upgrade costs across all systems, and accurate multi-fight/reset planning. Unknown balances remain unknown; manually selected rates are scenario inputs, not verified values.


## 2026-12-13: Wiki export integration begins

- Parsed the full user-supplied MediaWiki XML: 479 pages, 95 templates, 25 Lua modules, five Calculator pages, 105 redirects and 529 literal CostTable invocations. Source hash and permanent revision links recorded in WIKI_INTEGRATION.md and wiki-mechanics.js. The XML is retained in the project, not republished in GitHub.
- Added wiki-mechanics.js with 86 recipe display labels, shared craft proc EV, nested floor proc EV, raw linear/exponential cost table recurrence with rounding, caps and price/scaling overrides, selected contract and Obelisk tables, analytical Obelisk formula kept separate from table, and offline factors. Source-documented, not game-observed. All existing workbook recipe numbers match the wiki at displayed precision; Cryogem/Cyrogem spelling differs.
- Wired the wiki craft EV into production-model.js without changing opt-in, percentage clamp, rounding or other assumptions. 214 new assertions and 30 existing production/inference assertions executed successfully with transformed ES imports. Main and demo HTML untouched; native browser/Pages not verified.
- Do not silently replace existing prices or target logic: wiki CostTable floors individual workshop prices while baseline differences rounded cumulative totals; Obelisk prose and level-61 table override differ slightly. Offline caps apply to simulated gameplay hours; no automatic mode conversion yet. See WIKI_INTEGRATION.md for the scope and next extraction/graph milestone.


## 2026-12-13: Codex handoff

- Confirmed public main repository, 27 files at pre-handoff commit 71ce56b7acfc09123e63a1b73c1c9ac10744d0d3. Added AGENTS.md, ROADMAP.md, SOURCE_GUIDE.md, CODEX_START.md, expanded README, package.json with native Node test entry point, and privacy ignore rules. Raw source bundle stays local; six workbooks, XML/index, extracted data and artwork preserved; four videos omitted from working bundle, original archive retained. Do not publish private account data or original wiki dump.
- Full transformed-import regression at pre-handoff found one floating-point exact equality failure (99.99999999999999 versus 100 hours); changed that assertion to a tight absolute tolerance, no game/model change. Re-run baseline after handoff. Native Node and browser execution still require confirmation.
- First assignment: evidence-backed schema and first event-driven mining/crafting/upgrade slice. Existing UI and production logic unchanged. Codex should use local source bundle, not repeat source collection; missing data stays unknown.

- Handoff verification: pre-handoff transformed-import run passed 10 of 11 suites; the only failure was the objective integration exact-duration assertion. After the tolerance-only patch, that suite passed all 8 assertions on the committed source. Together this covers 11 suites (25 core/game test groups and 321 other assertions); not a native Node run. Added offline wiki indexer in tools/index_wiki.py. Working bundle ZIP passed archive integrity check; all 835 manifest-listed entries matched byte count and SHA-256. Wiki index reports 479 pages, 529 CostTable calls, 684 math expressions and no extraction errors (not proof of semantic completeness). Local dev server bound to loopback; raw sources remain outside Git. Native npm test and browser check are first Codex tasks.


## 2026-12-13: Database architecture and retrieval planning

- Reviewed the repository inventory, SOURCE_GUIDE.md and 25 recent commit descriptions. Existing wiki indexing, extracted source records, formula registers and implemented game models are the foundation; no unified cross-source query interface was identified in the reviewed GitHub material. Local-only tools remain unconfirmed.
- Agreed to focus on database architecture (schema/layout) and targeted retrieval, not repeat source collection or rebuild existing data. Storage technology remains open; SQLite is a candidate, not a requirement. Keep private source material outside public Git.
- Goal: agents, website and simulation development can request relevant upgrade costs, effects, formulas, dependencies, provenance and validation status without repeatedly reading unrelated research. Existing implemented simulations should continue executing conventional code directly.
- Next: design a compact query contract and map existing structured records into it; reuse existing indexing and models, then test retrieval on a small bar-upgrade example. Preserve unknowns and existing validation status. No game values validated, no implementation or performance benchmark performed in this discussion. The original private bundle is not required to begin interface design; its local contents were not inspected.

## 2026-12-13 wiki database integration
- Reconstructed game-index.json on main baseline 1c15dc2 from handoff scope. Local-only 0ca70ee was unavailable. Compare it if recovered. Updated AGENTS, README, SOURCE_GUIDE, WIKI_INTEGRATION, FORMULA_VALIDATION and ROADMAP. Added .gitattributes, wiki/, tools/import-wiki.mjs, tools/wiki.mjs and game-index.test.mjs. No runtime changes.
- Node 24.24 node --test (npm unavailable) passed 11 baseline and 14 final tests. All 479 body digests match. SQLite integrity ok. One-hit Craft, Workshop, Archaeology and Floors queries averaged 0.28–0.49 ms each over 100 warm calls, three files, 4295–36317 input bytes and 296–1048 output characters. Environment specific.
- Recheck licensing and attribution on refresh. Private W aliases and previous index IDs unresolved. Inspect Fishing parser issue before relying on affected data. No gameplay validation.

## 2026-12-14 Phase 1 database
Integrated wiki 9f35ba8 on main baseline 1c15dc2. Added DATABASE.md, coverage.json, workbooks.json, save-schema.json, tools/catalog.mjs, tools/workbooks.py, tools/save_schema.py and catalog.test.mjs. Updated game-index.json, .gitattributes, AGENTS, README, SOURCE_GUIDE, ROADMAP and FORMULA_VALIDATION. Public data excludes private values, workbook expressions and artwork binaries. No runtime changes.

Node 24.22 node --test passed 14 baseline and 18 final tests. Independent import matched all 2069 generated wiki files byte for byte. Six workbook hashes and formula counts match private evidence. See DATABASE.md for limitations. Preserve unresolved labels and parser warnings on refresh. No gameplay validation or Phase 2 work.


## 2026-12-18: Pending design — stochastic star rotations and joint farming

- Model farming actions as simultaneous resource-production vectors, especially veins and stars; account for opportunity costs and avoid double counting.
- Separate long-term upgrade planning (probability-weighted production) from conditional floor selection after observed star rotations. Evaluate available floors and resource marginal values, including switching costs.
- Respect active, unattended-online and offline schedule phases; only permit floor changes when supported by player availability or verified automation.
- Candidate model: five configurations, half-hour online rotations. Verify configuration count, timing, offline behavior, probabilities, independence and any seed predictability against designated sources. Uniform independent rotations are provisional assumptions only; preserve unknowns.
- For unattended periods, evaluate the fixed floor across possible configurations rather than assuming adaptive switching. For active periods, evaluate conditional actions per configuration.
- Prefer expected-value planning initially; consider stochastic branching or Monte Carlo only when affordability thresholds, purchase timing or adaptive decisions materially change outcomes.
- Status: design note only; implementation and validation pending. No governing instructions or game formulas changed.


## 2026-12-18: Empirical joint vein/star farming observation (v2.2.64)

- Player export: Obelisk 35, game speed 2.08, star spawn multiplier 6.2294796 at regular spawn upgrade level 17 (+85%), super star spawn multiplier 3.95343, auto catch 100%, double spawn 45%, triple spawn 13%, all-star multiplier 1.0605, vein spawn multiplier 14.67571248, vein income multiplier 1.65608832. Elixir, Starburst, Veinseeker equipped/fueled. Export floor 19 predates observation; Scorpio sighting floor 21 during observation, possible floors 21/27/36/44/59. Actual farming floor not independently confirmed. Player uses Vein Bomb for digital vein farming; drones shown paused.
- Preliminary screenshot at rotation remaining 29m: purple 43.1m, magma 537k, digital 277k, Scorpio 126 at level 2; next cost 173. At remaining 25m: purple 55.5m, magma 3.17m, digital 6313, Scorpio 65 at level 3; next cost 198. Collected 112 Scorpio over nominal 4m (1680/h), mixed upgrades and rounded timing. Spawn upgrade 17→18 cost 288k digital, 18→19 paid with magma (exact cost unknown); +95% final bonus. Predicted spawn multiplier 6.566208227 if independent scaling, unverified. 
- Main interval starts at remaining 25m (balances above), ends at next rotation showing 30m. End purple 148m, magma 27.7m, digital 104k, Scorpio level 6 with 6 remaining, super stars 15 (starting balance unknown). At remaining 15m player reported level 4 purchased, not immediately upon affordability. Level 3→4 cost 198; costs 4→5 and 5→6 unresolved. Main interval Scorpio collected = 139 + those two costs; full preliminary+main interval = 251 + those two costs. Do not infer purchase-time balances. Scorpio level 6 gives +90% pickaxe damage and +3% all-star bonus per displayed increments. 
- Main nominal 25m net vein gains: purple 92.5m (222m/h), magma 24.53m (58.872m/h), digital ~97687 (~234449/h), assuming no additional vein spending. Player reports 1–2m bomb depletion downtime; stars continued while other production stopped. Model bomb inventory/recharge separately from star accrual. Effective rates include downtime; continuous estimates conditional on no other changes: purple ~231–241m/h, magma ~61.3–64m/h, digital ~244–255k/h.
- Boost screenshot durations: 1h27m, 1h14m, 1h25m, 3d22h, 3h33m, 6h49m, 2h41m, 33m18s, 4m55s; player identifies last as XP-related. Export contains item_uptime_array and lootbug_and_elixir_uptime_array; exact mappings unresolved. End screenshot 33m18s boost shows 10m23s, implying ~22m55s between boost screenshots, not necessarily identical to balance interval. Use nominal rotation timing with uncertainty; boosts may be renewed/changed. End screenshot also shows spawn level 19, double star level 9, super star spawn level 10 (+20%), next cost 88476 digital; next spawn level cost 451k of cyan-icon resource (identity unverified).
- Evidence: player screenshots and export in Dec 18 project conversation. Observational baseline only; no simulator comparison executed. Preserve rounded balances, unknown costs, exact elapsed seconds, buff mappings and purchase times. No code or governing instruction changes.

## 2026-12-29: Archaeology optimizer reference registered

- Added `arch-optimizer-web` to game-index.json and SOURCE_GUIDE.md, pointing to https://github.com/lobogrande/IoM-Arch-Optimizer-Web at revision `7de0f2d99b2e470486a6cfe92e27d50db8572b90` and the observed v2.5.2 live interface. MIT license recorded. The reference is approved for future Archaeology subsystem and simulator methodology work without redundant game-accuracy auditing; explicit unknowns and conflicts retain their status.
- Relevant approaches: event-driven macro time advancement with detailed stochastic combat, selective Monte Carlo, adaptive successive halving, breakpoint-aware search and farm/push comparisons. Consider scoped reuse under MIT terms; retain existing JavaScript architecture and whole-game objective. No code, formulas, dependencies, governing instructions or validation status changed. Documentation/index-only update; game tests not run and no game accuracy claimed.
