# Standing development backlog
Updated 2026-12-13. Working branch simulator-p5. Last tested code commit d509a61cca9e641944303fbbbd9b12b40c57a564. Start here rather than repeating research or requesting another assignment. Follow AGENTS.md. Check current HEAD and CI, update this file after each meaningful increment, work down the highest-priority unblocked tasks. A completed candidate/software task is not a verified in-game mechanic. No merge without approval.

## Immediate priorities (next increment)
- [ ] A01 — **Next:** integrate regular W1 damage upgrades I/II from existing planner and C01 Upgrades D12/D16, C04 damage pool and wiki Upgrades rev34919. Recheck actual price tables, cap and XP prerequisites; use explicit price alternative, preserve full regular pool including non-modeled card/statue effects. Quote and purchase in common ledger, automatic action generation, two successive purchase tests. Do not assume gold-cost W1 III–V free; add gold currency and sources before those.
- [ ] A02 — Generalize upgrade registry and safe CostTable extraction (all five currency vectors, offsets, level/scaling overrides, cap and rounding, explicit unsupported formula strings; no eval). Expand Workshop and drone upgrade transitions only after their downstream effects are represented.
- [ ] A03 — Audit import mappings against private v2.2.62 fixture using tools/audit-account.mjs. Fill source-supported field/slot metadata; keep unresolved slots explicitly unknown. Map XP level and unlock predicates, separate permanent/floor/equipment effects. Verify source version and overcap before applying. Do not publish private fixture or audit containing account values.
- [ ] A04 — Add account-driven browser adapter behind an experimental entry point, preserve index.html/demo.html and artwork. Show the minimal missing inputs for chosen goal, step-level ledger, elapsed time, evidence, and replan. Native browser smoke test before claiming availability. CLI is already working, browser UI is not yet connected.
- [ ] A05 — Improve automatic acquisition strategies: multi-currency targets, active-window partial crafting, bounded variable batches, resource reserves, explicit floor-specific speed, direct bars, support fuel/coal affordability targets, avoid horizon-only waits when more informative events exist. Compare with tiny exact enumerations, distinguish budget exhaustion from proven impossible; retain deterministic replay.
- [ ] A06 — Extend contract system: reward proc semantics, next observed offers, source-backed generation/reduction/rounding, completion counts and cap verification; not permanent across prestige. Add production upgrades only when affected joint rates update reliably.
- [ ] A07 — Connect source-backed drone point prices to purchases, grade XP/fuel duration, production effect graph and observed profile validity. Prevent old profiles from silently representing new equipment/effects.
- [ ] A08 — Integrate actual floor push events, remaining clears, world and XP/Obelisk gates; update accessible floors only after supported unlock. Extend combat beyond terminal expected defeat with explicit reward ledger, next health, unlock conditions, clocks and measured hit data.

## Completed candidate milestones (with executable tests)
- [x] P0: source bundle and index, attribution, 529 raw CostTable occurrences, 86 recipe definitions.
- [x] P1: immutable scheduled simulation, distinct ore and bar balances, Workshop W1 damage purchase, spending/crafting tests.
- [x] P2: 86 displayed ore-health labels, 132 floor compositions, conditional crits, bounded candidate serial targeting, persistent HP reference model, stat DAG.
- [x] P3: charge/fuel/coal clocks, joint rates constrained by equipment and feasible deployment, 13 bomb and 11 fuelled suit definitions, drone price quotes, replayable macro comparison.
- [x] P4a: generalized 178-resource catalog, all 132 floor IDs; known subset of balances used in executable states, unknowns preserved in import; support balances exposed once through walletView.
- [x] P4b: fixed Elixir/Veinseeker array indices using ExportStats guide rev35366, per-field and per-slot audit, version/inconsistency reporting.
- [x] P4c: automatic Workshop, farming, crafting, support, schedule/cooldown action discovery, exact-state duplicate detection, bounded greedy/beam comparison, replay; synthetic Workshop 2.02h vs previous hand-planned 2.56h.
- [x] P4d: optional schedule-aware persistent expected-HP fight, farming between attempts, terminal defeat; no unverified reward or level grants.
- [x] P4e: known contract offer consumption and CP reward, four W1 upgrade transitions, damage/craft yield feedback; source-backed discount helper, explicit price rounding.
- [x] P4f: account-driven prototype API and local CLI, coverage/missing-input report, step-by-step plan explanation, optional single-condition calibration.
- [x] P4 native Node 22 regression: 18 suites passing (run 49083915505; code commit d509a61cca9e641944303fbbbd9b12b40c57a564).

## Blocked or partially supported (continue other tasks)
- B01 — Real game account forecasts: D01 does not include wallets/highest reached floor; actual remaining HP, equipment/fuel seconds and current schedule may be needed depending on goal. Ask only after targeted coverage report. Do not ask for every resource.
- B02 — Joint mining/attack timing: square radius documented, but placement, overlapping damage, polling, marks, overcap crit semantics, world modifiers and exact clear time unresolved. Use explicit measured/candidate profiles. Single-condition calibration now available; don't invent rates.
- B03 — Complete bomb interactions: discrete auto timing, Cherry/Battery/D20/Infinity/Founder recursion, mark interactions, damage/ore reward accounting, automatic offline behavior. Current charge model is fluid expected, not exact RNG.
- B04 — Complete drone/portal behavior: grade thresholds, movespeed/radius, suit stacking, Midas conflict, fuel save and grade XP, portal replacement combat. Quote-only data does not imply purchase support.
- B05 — Contract generation and reward stacking: only supplied offer sequence and expected rewards executable. No assumption of infinite contracts, zero generation costs, or automatic procs.
- B06 — Account schema: complete source-based semantics/units for all 280 fields and 730 slots remain unfinished; no silent defaults. Known unvalidated versions need explicit consent.
- B07 — Actual source-backed price rounding, temporary buff stacking, game clock semantics and independent in-game observations remain unverified.
- B08 — Combat: expected-value terminal target only, no actual rewards or next Obelisk unlock, explicit support clock policy; no guaranteed victory.

## Later backlog (work in dependency order)
- [ ] E01 — Passive economy: veins, stars, lootbugs, frogs, chests, items, relics, cards, XP; separate simultaneous vs competing activities, currency-specific offline penalties.
- [ ] E02 — Temporary effects: durations, activation costs, expiry events, state-dependent multipliers, re-evaluate profiles after changes.
- [ ] E03 — Broader stat graph and normalized resource/upgrade definitions; multiple worlds, permanent pools, cap changes, conditional effects; cycle and duplicate checks.
- [ ] E04 — Prestige: source-backed PP, prerequisites, exact resets/retained state, skill upgrades, rebuild time; bounded multi-prestige comparison. Never assume contract upgrades survive.
- [ ] E05 — Skill trees, challenges, constructs/statues, fishing, pets, archaeology, arcanist and later worlds, in value/dependency order.
- [ ] E06 — Advanced search: conservative dominance, adaptive depth, memory/time budgets, best-first/branch-and-bound on justified subproblems, robust alternative assumptions, exact small-case comparator. No unsupported global optimum claim.
- [ ] E07 — Goals: farther Obelisk/floor/unlock/damage/production/prestige milestones, compare immediate vs farther plans, actual unlock transitions.
- [ ] E08 — Validation: paired game observations, source discrepancies, calibration error, long-duration and complex search benchmarks, mobile/desktop browser testing, local storage, save compatibility and artwork preservation.
- [ ] E09 — Release review: candidate branch regression and user review before any main merge. Document which mechanics are truly game-observed.

## Session close rule
Commit tested changes, log exact outcomes, mark blocked vs pending honestly, leave the next concrete task at the top. Continue with unblocked work within the current execution environment; this file is the durable handoff, not a promise of background execution.

## P5 standing assignment — all work remains active until verified complete
User instructed not to stop for another routine prompt after a milestone. Continue through unblocked work within the current execution session. Preserve unfinished and blocked items across sessions. Do not claim completion of untested or evidence-blocked work.
- [ ] P5.01 Search reliability: separate acquisition targets, partial and larger crafting batches, simultaneous affordability, fuel/coal targets, expanded vs pruned-state deduplication, multi-width incumbent retention, exact small-case comparator, goal-aware ranking and diagnostics.
- [ ] P5.02 Regular W1 and later damage purchases, levels, prices, caps, XP/Obelisk prerequisites, aggregate damage pools, gold.
- [ ] P5.03 Normalized upgrade registry: safe 529-occurrence coverage audit, vectors, scaling, overrides, currency changes, caps, discounts, rounding, predicates, effects, attribution, unsupported expressions.
- [ ] P5.04 Executable upgrade economy: regular, workshop, gems, contracts, bombs, drones, ore/craft production, speed, cost reduction, passive income. Actual state transitions, not quotes.
- [ ] P5.05 Production dependencies: damage, attack speed/radius/crits, ore/floor multipliers, game speed, bombs, equipment/fuel, buffs, world/floor. Recalculate, select validated condition profile or invalidate; no stale rates.
- [ ] P5.06 Common ledger: source-backed currencies, reservations, caps, acquisition, multi-currency costs, conversion and reset rules.
- [ ] P5.07 Bomb/drone purchases, unlocks, grade XP, fuel, damage/radius/speed, capacity/recharge/free chances, mark/portal effects. Invalidate affected profiles.
- [ ] P5.08 Contracts: generation, selection, demand/reward rounding and procs, reductions, rerolls, completion and reinvestment. Known offers fallback.
- [ ] P5.09 Floor advancement: clears, actual push time, world/quest/XP/Obelisk gates, accessible floor updates.
- [ ] P5.10 Combat: persistent HP, armor, timer/cooldown/clocks/buffs, early finish, supported rewards and unlocks, expected vs guaranteed.
- [ ] P5.11 Passive economy: veins, stars, lootbugs, frogs, chests, cards, relics, items, XP/levels; simultaneous vs competing and offline.
- [ ] P5.12 Actual account audit and goal-specific missing inputs; source-supported configuration, preserve raw privately.
- [ ] P5.13 Experimental local browser planner: import, coverage, goals, schedule, relevant balances, assumptions, search comparison and replay, uncertainty, worker and browser smoke tests; preserve existing UI.
- [ ] P5.14 Calibration: ore/bar income, clears, charges, fuel, crafting, damage changes, combat observations, condition/time/version metadata and residuals.
- [ ] P5.15 Prestige and longer horizons: PP, eligibility, resets/retention, effects, skill tree, rebuilding and bounded alternative routes.
- [ ] P5.16 Testing: all regressions, exact search fixtures, accounting, scheduling, invalidation, unlocks, native CI, browser tests, simulation/search benchmarks.
- [ ] P5.17 Continuity: maintain AGENTS/TASKS/ROADMAP/LOG/VALIDATION/registries/audits/docs; tested commits, no automatic merge. Keep next unblocked task explicit.
