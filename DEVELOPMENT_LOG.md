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
