# Idle Obelisk Miner Progression Optimizer

Phase 2 began with the [experimental Workshop replay](WORKSHOP.md). Run `node tools/plan-workshop.mjs` to compare automated and greedy routes on synthetic inputs. The browser planner is unchanged.

See [DATABASE.md](DATABASE.md) for coverage, queries and private source boundaries. Use [game-index.json](game-index.json) for targeted evidence and implementation lookups. The [wiki data](wiki/NOTICE.md) is CC BY-NC-SA 4.0. See [SOURCE_GUIDE.md](SOURCE_GUIDE.md) for offline queries.

A browser-first, locally running progression planner that aims to minimize real elapsed time to a selected game goal. Existing functionality is a partial, candidate-model optimizer; a complete validated simulator is the next engineering milestone.

## Development
Start with [AGENTS.md](AGENTS.md), [ROADMAP.md](ROADMAP.md), [SOURCE_GUIDE.md](SOURCE_GUIDE.md), and [CODEX_START.md](CODEX_START.md). Read [PROJECT_BASELINE.md](PROJECT_BASELINE.md), [WIKI_INTEGRATION.md](WIKI_INTEGRATION.md), [FORMULA_VALIDATION.md](FORMULA_VALIDATION.md), and [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) for design and evidence.

Requires Node.js 22+ for tests and Python 3 for a local static server. No npm dependencies or build step.

```sh
npm test
npm run serve
```

Open http://localhost:8000/demo.html for the fictional account or http://localhost:8000/index.html for a locally imported export. Do not publish private account data. Source bundle setup is in SOURCE_GUIDE.md. The existing GitHub Pages deployment has not been browser-verified.

## Module map
- optimizer-core.js: scheduled resource accumulation, waits, purchases, beam search.
- game-model.js: save inspection and candidate formulas.
- wiki-mechanics.js: pinned wiki rules, cost and production primitives.
- production-model.js / rate-inference.js / floor-economy.js: craft expectations, rates, floor catalogs and projections.
- farm-routing.js: competing farming strategies and active-only switches.
- planner-search.js: legacy UI adapter, production reinvestment, greedy/beam comparison and fixed-unlock milestone comparison.
- obelisk-objective.js: candidate armor/expected fight threshold, not complete combat.
- index.html / demo.html: existing main and isolated synthetic demo.

- simulation-catalog.js / event-simulator.js: experimental P1 event-driven mining, separate ore/bar wallets, crafting and Workshop purchase replay. See [SIMULATOR_P1.md](SIMULATOR_P1.md); not integrated into UI.

- mining-model.js / stat-graph.js / combat-model.js: P2 source-backed reference health, conditional crits, candidate serial mining rates and isolated multi-attempt Obelisk model. See [SIMULATOR_P2.md](SIMULATOR_P2.md). Not game-validated.

- support-system.js / joint-production.js / event-search.js: P3 bomb/fuel/coal budgets, whole-production profiles, source-backed cost quotes and bounded replayable macro search; see [SIMULATOR_P3.md](SIMULATOR_P3.md). Experimental, not game-validated.

## Experimental account planner (P4)
See [SIMULATOR_P4.md](SIMULATOR_P4.md) and [TASKS.md](TASKS.md). The local CLI supports a synthetic automatic plan demonstration: `node tools/plan-account.mjs --demo`. For private saves, `node tools/audit-account.mjs path/to/export.json` reports coverage; `node tools/plan-account.mjs path/to/export.json path/to/config.json` runs a supported account scenario. Keep private configuration and reports local. The browser planner is unchanged, and the simulator is not game-validated.

## Experimental browser planner (P5)
On simulator-p5, run npm run serve, then open http://127.0.0.1:8000/experimental.html. Local save/config only, worker-based automatic planning, relevant balances and explicit production profiles. Fictional demo and actual Chromium smoke pass; not deployed to main or game-validated. See SIMULATOR_P5.md and TASKS.md for scope and remaining work.

P5 calibration CLI: `node tools/calibrate-account.mjs local-observation.json [local-profile-options.json]`. See observation-model.js and observation-model.test.mjs for schema/examples (tests are synthetic). All observations/configuration/derived private plans stay local. Measured profile generation requires production-only conditions and exact version/damage; unsupported mechanics remain explicit.

Experimental browser calibration: load account, prepare relevant inputs or an advanced configuration, create a blank local observation template or load a local JSON, audit it, prepare the calibrated configuration, then review and activate it. Replaces only the selected floor/mode in a copy. Optional grade progression and production upgrades use advanced config; examples in production-investment.test.mjs, passive-support.test.mjs, drone-grade.test.mjs (synthetic). No private values uploaded.

Benchmark: `node tools/benchmark-simulator.mjs` (synthetic schedule and bounded-search scenarios; measured runner time varies). The experimental browser transition limit is total across search widths. Advanced support examples in suit-coal.test.mjs and fuel-search.test.mjs; world-cost.test.mjs demonstrates explicit undiscounted price variant. Keep private data local.

### Timed skill goals
Use Advanced local configuration in experimental.html with the same export as the account scenario. See skillFixture() in prototype-fixture.js for synthetic input. Set goal to {"kind":"skill","id":"skill:3","target":1} and scenario.skillRoute to {"id":"skill:3","target":1,"obelisk":4,"fixedEffects":true,"purchaseSeconds":2}. These numbers illustrate inputs only. Supply the confirmed Obelisk level and real action timings. Account import supplies provisional levels. Include Skill points in resourceScope, accountOptions.balances and currencyRates for relevant modes. To enable bit conversion, track Skill bits too and specify scenario.skillBitBatchSeconds. A single active batch converts ten bits per point. The planner can wait for passive claims, respect reserves and buy prerequisites in sequence. The search holds skill effects fixed, uses expected rewards where enabled and makes no optimality guarantee. Missing ranks, conflicting costs and uncertain multi-rank prerequisites can block planning.
Simple setup now supports timed Skill Tree levels. Enter confirmed pack availability as a maximum count, choose whether to combine bits and give active action durations. External currencies stay disabled for this setup by explicit consent. Advanced scenario.skillPointPack accepts available=true, maxPurchases and seconds per purchase. Track Gems via the wallet or the support generator. Direct currency goals take explicit real-hour rates for scheduled modes.

### Optional Chronokeeper investment
For an advanced Item chests or Relic chests resource goal, set scenario.skillRoute to {"id":"skill:15","target":1,"fixedEffects":true,"chronokeeperEffects":true,"obelisk":4,"purchaseSeconds":2} with your confirmed level and timing. Enable a matching passive scenario. The opt-in flag makes Chronokeeper the exception to fixed skill effects. Requires an unowned mapped skill and known prerequisites. Search can buy it before going offline or skip it. Subsequent offline chest rates double and the bank cap rises by one. For tracked non-Founder bombs also specify chargePolicy "preserve-existing" on the route and profile conditions for bombCapacities before and after the increase. This is a candidate expected-value model.
World 1 Workshop purchase goals use the simple setup or an advanced goal {"kind":"workshopUpgrade","id":"unlockExperience","target":1}. Set scenario.workshopProduction with targetId matching the goal, effectVariant "purchase-only", priceVariant "wiki-floor", allowCandidate true, confirmedObeliskUnlockThrough and buySeconds. Supply tracked balances for all bills. Imported levels determine which earlier unlocks remain. Keep using the Workshop damage goal for pickaxe purchases. Production effects require the separate profile-dependent mode for Plenty and Transmuter.
Workshop catalog covers 37 records across Worlds 1–4. The purchase menu offers 30 entries alongside the dedicated World 1 pickaxe goal. Four conflicting cap rows and two missing export slots remain excluded. For later worlds supply worlds_unlocked in the export or confirmed worldsUnlocked in the advanced Workshop config. Worlds 3–4 require allowApproximatePrices true because large amounts exceed exact integer precision. The simple setup displays gross bar requirements before balances.

### Later-world Workshop investments
In experimental.html choose damage, resource or Obelisk and expand “Compare later-world Workshop investments”. Select eligible W3 pickaxe or W4 combined damage and supply confirmed Obelisk access. Use the wiki-floor price option. Simple setup applies only the pickaxe component. The final aggregate is unrounded.

Advanced scenario.workshopProduction can use {"allowCandidate":true,"effectVariant":"calculator-ratios","priceVariant":"wiki-floor","allowApproximatePrices":true,"buySeconds":2,"confirmedObeliskUnlockThrough":65,"upgrades":{"w3Pickaxe":null,"pickaxeBomb":null}}. Replace the example timings and unlock threshold. Null requests the matching imported level. The additional IDs w2Bomb, w3Bomb and recharge require support. Joint profiles must match the resulting bombDamage or bombRechargeMultiplier, with any applicable bombCapacities. Supply startingBombDamage if absent from the export. Do not combine profile-dependent output tables and calculator-ratios in one Workshop configuration.
Unlock a floor ends at the unlock event, before moving there. Include the current highest unlocked floor among accessible floors. Confirm remaining gates, initial clears, multiplier and rounding. The form adds future profiles within the same world. Enter expected clears per game-hour for counted modes. Advanced joint profiles supply clearsPerGameHour for their equipment and fuel state. Offline clears and crossing world boundaries are excluded.
