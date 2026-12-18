# Engineering roadmap — current handoff, 2026-12-13

Phase 2 began with the [experimental Workshop replay](WORKSHOP.md). Run `node tools/plan-workshop.mjs` to compare automated and greedy routes on synthetic inputs. The browser planner is unchanged.

Phase 1 (2026-12-14) supersedes earlier startup tasks. Start with game-index.json and DATABASE.md. Keep the malformed Fishing Aquarium table flagged. Use coverage.json to identify unmodeled prerequisites. Defer game accuracy checks, including five bar upgrades, to an authorized broad review.

## Current baseline
Pre-handoff commit: 71ce56b7acfc09123e63a1b73c1c9ac10744d0d3. Existing browser planner works as a partial candidate model, not a complete game simulator. Main and fictional demo share ES modules; no build tool. Existing optimizer handles daily schedule and start phase, accumulation, affordability, spending, beam/greedy search, floor routing, two crafting reinvestments and a fixed-unlock milestone comparison. Wiki-backed craft EV is connected. New wiki cost/floor/offline primitives are reference functions, not fully wired in. The armor threshold is not a victory prediction. Browser deployment and real-game calibration remain unverified.

## P0 — Source ingestion and trustworthy schema
Use game-index.json, workbook-evidence.json and missing-data.json. Build a versioned catalog schema and extraction pipeline for one slice first. Store normalized game facts separately from raw inputs. Use stable IDs for resources, stats, actions, activities, unlock predicates. For each rule record source revision or workbook/sheet/cell, units, version, effect operator, input/output IDs, conditions, precision, evidence status and unresolved alternatives. Preserve unknowns; reject duplicate IDs, dangling dependencies, invalid units/caps. Do not interpret every wiki link as a computational dependency. Derive dependency edges from explicit definitions; detect cycles (feedback through state transitions is valid, instantaneous cycles require resolution).

## P1 — First executable vertical slice (candidate implementation on simulator-p1)
Implemented the narrow Workshop slice in simulation-catalog.js and event-simulator.js, with 72 passing assertions; see SIMULATOR_P1.md for exact scope and evidence. Remaining P1: native regression and before/after game calibration, then replayable search adapter. No interface changes.
Mining -> ore wallet -> crafting -> bar wallet -> regular/workshop damage upgrade -> recomputed damage -> mining. Reuse existing core and sources. Define immutable account state, separate resources/levels/derived stats, selected floor, real elapsed time and phase. Implement event advancement to schedule boundary, affordable action, or modeled cap; purchase and craft events with explicit resource conservation and timing. Offline accrues eligible ore, not ordinary auto-crafted bars; model deferred crafting explicitly and handle direct bars separately. Verify floor composition and base recipes against local sources. Use an explicit measured/candidate rate where damage-to-clears physics remains unresolved; never present guessed throughput as observed. Choose a small documented upgrade with known price/effect and no uncertain unlock. Keep the new simulator separate until it passes tests and matches existing supported behavior. Recompute dependency outputs after upgrades, not merely multiply total damage by an arbitrary factor.

Acceptance: executable synthetic fixture demonstrates ore acquisition, spending ore for bars, buying upgrade with actual vector, stat recomputation, and changed future production when supported by evidence. Tests cover no double counting, no negative resources, unknown fields, blocked actions, two successive purchases, schedule phase and offline limits, conservation, replay determinism. Include a before/after expected-value example and explain exactly which values are evidence vs assumptions. All baseline tests pass. No UI expansion required.

## P2 — Combat and floor progression (candidate implementation on simulator-p2)
Initial mining model, conditional crits, full displayed ore-health catalog, reusable stat graph, calculated active pickaxe-only P1 path and isolated persistent-HP Obelisk attempt primitive implemented. See SIMULATOR_P2.md. Next: validate actual clear timing/targeting with measurements; model bomb/drone interactions; then schedule-aware combat and full replayable optimizer. Native Node regression confirmed (13/13 via GitHub Actions); game observation outstanding.
Derive floor HP/armor/clear requirements and attacks, crit stacking, caps, bombs and drone interactions from source. Validate against observations. Calculate accessible floors and push time, not free teleport to unreached floors. Model Obelisk remaining HP, armor, fight duration, cooldown and persistent damage across fights; choose resource farming vs fighting. Preserve distinction between analytical and rounded table values. Compare next and farther goals with actual unlocks.

## P3 — Economy subsystems in dependency order (candidate implementation on simulator-p3)
Initial bomb charge, drone fuel, coal and equipment budgets integrated with the narrow P1 event simulator through explicit joint production profiles. Source-linked bomb/drone reference data and cost quotes added, along with bounded replayable beam/greedy macro adapter. See SIMULATOR_P3.md. Next: real targeting/mark behavior and joint-rate observations, actual drone upgrade transitions/grade XP, wider wallets, schedule-aware Obelisk fights and automatic action generation. Current joint rates remain supplied, not predicted from full combat.
Add bombs (charge/recharge/capacity and Transmuter/BoP), drones (fuel and grade), veins, lootbugs/frogs, contracts/CP, workshop/gems, stars, cards, relics, items/temporary buffs, skills, prestige/PP, pets/fishing, archaeology, challenges, world monuments/statues, arcanist and later systems. Each increment must add source-linked rules, isolated tests and integration tests. Do not assume this order is a fixed game unlock order; follow prerequisites and leverage relevant production bottlenecks. Explicitly model passive simultaneous generation vs mutually exclusive player actions.

## P4 — Account-driven search and UX (candidate on simulator-p4)
Implemented generalized catalog and account import coverage, automatic supported actions/event waits, bounded replayable search, terminal schedule-aware expected combat, known-contract completion and four W1 CP upgrade transitions, local CLI prototype and optional single-condition calibration. Native Node 22: 18/18 suites pass. See SIMULATOR_P4.md and TASKS.md. The narrow CLI works; real account forecasts still require wallet, floor and production inputs; UI and broad economy remain unfinished.
Expand current search to replay simulator events and dynamic prerequisites; compare greedy, beam and small exact enumerations with identical starting state and schedule. Adaptive lookahead (5 steps initially, deepen when delayed gains/near ties justify it), meaningful pruning, resource locks/reserves, zero or multiple prestige actions (initially cap two), bounded budgets and explicit not-reached result. Only report best feasible path found. Show next action, how to acquire resources, roadmap, real elapsed time and uncertainty; keep manual inputs only for missing material values. Optional calibration, not mandatory timed farming.

## P5 — Validation and delivery
Use synthetic fixtures. Reserve game comparisons for an authorized broad review of a substantial, complete system. Reconcile conflicts, audit save array mappings and resource coverage; run native Node regression and browser smoke tests on main/demo and on mobile layouts. Record exact source versions and tolerances. Preserve artwork attribution and privacy. No claim of a full optimizer until end-to-end game behavior is validated.

## P5 — Economy expansion and usable experimental planner
Candidate on simulator-p5: improved acquisition/search, regular known-price purchases, 338/529 normalized price occurrences, isolated local browser with worker/actual Chromium smoke, expected same-world floor progress, passive freebies/chest expectations, Midas purchase/profile validity, prestige/XP references. Native 25 suites + six Python tests. See SIMULATOR_P5.md and complete standing TASKS.md. Broader executable economy, calibrated production, all gates/reset rules and real-account validation remain outstanding.

P5 continuation: actual Gem pickaxe/sell/bank/bomb and six base drone purchase types, 86 approximate ore prices, explicit Gold/DP conversion, automatic demand back-chaining, strengthened production dependency matching, corrected Gem import mappings and local calibration CLI. Native 28 suites, six Python tests and Chromium passed. Continue unified support/passive wallet rewards, source-backed production purchases, real-account configuration and remaining P5 tasks. See SIMULATOR_P5.md/TASKS.md.

P5 continuation: shared passive/support Gems and reward conservation, contract recharge, Workshop Plenty/Transmuter actual purchases, browser calibration and exact profile replacement, event-driven drone grade XP and refueling. Native 32 suites, six Python tests, CLI and Chromium passed. Next suit unlocks, coal upgrades, broader search/benchmarks, passive economy and prestige; see TASKS.md.

P5 continuation: suit unlocks and upgrade transitions, two coal purchases, fuel-batch action generation, aggregate search budget, scoped regular World bar cost reduction, imported support consistency and unlock-to-grade goals. Native 35 suites, six Python tests, CLI, benchmark and Chromium passed. Next generator level/capacity/production and further passive/progression systems; TASKS.md retains all remaining priorities.

P5 continuation: natural vein candidate (203 resource definitions) and source-backed expected star/Super Star model (227). Isolated native Node 48/48, six Python, CLI and benchmark passed; tests include offline schedule, wish/follow applicability, separate spawn streams, C06 overlapping expected bonuses, ledger ownership and resource goal. Next: lootbug income, timed star rotation/follow and Starburst/Elixir evidence, fuel-save/vein interactions, save-stat adapter, dynamic upgrades, observations and prestige; see checklist. No gameplay validation claim.

P5 continuation: bounded lootbug banking and expected free/golden tangible rewards integrated with shared Gem wallet, event timing and active claim search. Isolated 55 Node tests, six Python, CLI and benchmarks passed. Next: lootbug/vein/star temporary effect interactions, fuel save, actual targeting and joint production, additional passive rewards and observations; retain lootbug actual clock/cap and reward validation as open.

P5 continuation: bounded joint vein production with earlier-ore portal routing, powered/unpowered Veinseeker profiles and explicit active pre-clear Veinmorpher cast/quality expectations. 66 Node tests, six Python, CLI and benchmarks passed on isolated branch; combined portal/morph, actual targeting, fuel-save and temporary effects still open. See FORMULA_VALIDATION.md and PROGRESSION_CHECKLIST.md.

P5 continuation: opt-in expected fuel-saving debit and source-supported additive Coal upgrade, with known save percentage adapter. Isolated 71 Node tests, six Python, CLI and benchmarks passed. Remaining: risk-aware/actual outcome validation, combined mining/support targeting, temporary effects, dynamic production stat graphs, later passive systems, interface and prestige.
Consolidated P5 and workshop-loop. Next inventory and import coverage.
## Phase 2 inventory
Run node tools/skill-slots.mjs then node tools/phase2.mjs after catalog or importer changes. phase2.json lists topic evidence, 12 review axes and dependent work. Nine of 142 non-reference topics show partial evidence across import, simulation, search, UI and functional tests. This measures implementation breadth only. Review aliases and unmapped topics before estimating completion. Next connect reviewed prerequisites and costs to skill planning. Keep ambiguous slots 6, 18, 68 unresolved.
Regenerate with node tools/skill-catalog.mjs. Purchase preview supports point and bit balances. Next integrate timed acquisition and resolve conflicting sources before applying effects.
Timed skill acquisition now supported in advanced configurations. Ten topics show partial five-axis overlap. Next resolve skill effects and expand reusable acquisition support.
Store pack and skill goal integration brings partial five-axis overlap to 11 topics. Next track supported effects after purchases and improve resource acquisition routing.
Optional Chronokeeper investment supports chest goals. 12 partial five-axis topics. Next prioritize reusable effect dependencies and additional supported investments.
Regenerate using node tools/workshop-catalog.mjs then node tools/phase2.mjs. Extend beyond World 1 only with reviewed mappings, costs and gates.
Workshop coverage expanded through World 4. Blocked records and supporting evidence appear in phase2.json and workshop-catalog.js. Next improve acquisition search for shared bills and upgrade routes.
Full Workshop bill acquisition and per-level alternatives implemented. Next connect additional reviewed production effects and progression gates.
Five later-world Workshop definitions now support calculator-ratios. Next expose and integrate the supported floor progression model while keeping world gates explicit.
Floor unlock goals now available in simple and joint scenarios. Next support production targets over explicit sustained intervals.
Sustained production targets now include the hold interval in elapsed time. Extend acquisition paths for generator upgrades and distinguish missing production coverage from a known zero rate.


## 2026-12-14 GitHub evidence workflow

The GitHub-only evidence workflow is active. See missing-data.json and workbook-evidence.json. Structural tests passed 108/108. Continue generator acquisition where supported and leave unknown prices unavailable.

## 2026-12-17 Generator acquisition

Generator level goals now run through the account planner, shared event simulator and experimental browser. The isolated setup needs no mining inputs. It supports optional Coal investments, cycle timing, repeated Fuel batches and per-level spending. The planner distinguishes a missing production profile from an explicit zero rate. The current inventory records partial integration for 13 topics. Full game validation is still deferred.

Next extend the same acquisition flow to direct Coal upgrade targets, including prerequisite generator levels, explicit missing prices and competing Fuel reserves. Preserve the existing joint-profile path for accounts with passive Gem income. Keep the remaining evidence gaps in `missing-data.json`.

## 2026-12-17 Direct Coal purchases

The experimental planner now targets any of the 16 documented Coal upgrades in the isolated generator setup. It can compare saving for the next rank, increasing production, adding capacity and meeting generator prerequisites. The simple browser setup protects Coal, Fuel and Gems. Missing mandatory prices stop the route. Optional price gaps leave supported alternatives available. The inventory now has 14 topics with partial coverage across the five integration areas.

Next expose optional passive Gem claims for generator and Coal targets in the browser. The advanced joint path already demonstrates a claim funding a generator prerequisite. Reuse its reward ownership and timing. Keep isolated plans independent of mining profiles and show why a Gem shortfall blocks them.

## 2026-12-17 — Freebie Pack acquisition

The experimental generator and Coal setup now supports optional Gem claims through the existing passive engine and shared wallet. The browser shows the pack deficit, collection times and remaining bank. Existing packs work without a timer. New banking requires an explicit clock and eligible modes. Ordinary payout and exact clock behavior remain open in `missing-data.json`.

Next make the generator setup available for direct Coal, Fuel and Gem balance targets. Carry forward schedule boundaries, protected spending and active claims. Compare direct accumulation with supported investments under the same budget and retain manual resource profiles for other scenarios.

## 2026-12-17 — Direct generator balance targets

The experimental resource goal now offers generator-based Coal, Fuel and Gem acquisition alongside the manual rate path. The browser reports the target balance after each action, ending balances and a time comparison with saving directly. The search can craft a smaller batch before unattended play to free storage. The inventory now lists 15 topics with partial integration across the five tracked areas.

Next extend the same acquisition route to a powered-duration goal for one equipped drone. Start with the existing fuel and grade model and an explicit remaining timer. Compare refueling immediately, crafting additional Fuel and waiting for the next active window. Preserve reserves, credit only supported burn time and report missing inputs without inferring equipment or grade.

## 2026-12-17 — Drone powered time

The experimental planner supports cumulative powered minutes for one equipped drone on the current floor. It plans refills, Fuel production, optional generator investments and pack claims around active windows. It shows elapsed, powered and paused time, grade, refill counts, starting and remaining timers, and ending balances. Fixed grade and optional grade progression share the existing support clock.

Next expose the existing fuel grade objective through this same browser setup. Require a reachable target within the confirmed cap. Compare collecting enough XP with current resources against investing in production. Keep grade timing and reward effects explicitly provisional.

## 2026-12-17 — Equipped drone grade goals

The account worker and experimental page now support a target grade for one confirmed equipped suit. They show the difference between earning XP, burning fuel without XP and waiting without power. The plan can stage refills across grade changes, preserve reserves and compare funding routes. The advanced multi-system grade goal still uses its original support setup.

Next extend these drone routes to compare Fuel Duration and Drone Experience Gain purchases with spending Coal on Fuel. Start from the tracked Coal rules, confirmed current ranks and the generator gates. Recompute remaining XP time and new refill durations after each purchase. Preserve already loaded seconds and earned XP, and retain the fixed-multiplier option when ranks are unknown.
