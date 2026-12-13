# Idle Obelisk Miner Progression Optimizer — Project Baseline
Updated: 2026-12-12
Status: Design intent retained from 2026-12-12. Partial optimizer and wiki primitives now implemented; see ROADMAP.md and latest DEVELOPMENT_LOG.md for current state and CODEX_START.md for the next task. Comprehensive simulator not implemented. Do not describe planned features as implemented.

## Mission
Build a browser-first, locally running optimizer for Idle Obelisk Miner. Import a fresh game-save JSON at the start of each planning session; automatically recommend the fastest feasible progression toward a user-selected goal, subject to the user's play schedule. Desktop port only if necessary. Preserve model/UI separation.

## Existing work and evidence
- Earlier standalone HTML damage planner: `obelisk_damage_planner.html`, initialized from a v2.2.62 save (Obelisk 33, floor 60, pickaxe damage approximately 3.09940419237819e14). It ranks marginal log-damage gain per farming hour and simulates purchases. This is a limited prototype, NOT a validated full-economy optimizer.
- Project reference: `Idle_Obelisk_Master_Reference.md` and HTML version, containing 37 original artifacts, six Excel workbooks (85 tabs, 154,425 formula-bearing cells, 716 workbook images), three research reports, save exports, earlier HTML planner prototypes, evidence/conflict log. These were confirmed in prior project sessions, but are not necessarily present in this GitHub repository.
- Workbooks are sources of formulas AND artwork/icons, comments, hidden tabs, metadata, and other valuable information. Preserve provenance.
- Different saved snapshots represent different game states; never merge their balances or assume unknown values are zero.
- This repository was confirmed accessible on 2026-12-12. README was present; full code inventory remains unverified.

## Confirmed product decisions
1. Automatic optimization is primary. User should not need to manually simulate alternatives. Optional what-if sandbox is secondary.
2. Show a clear next best action and several-step roadmap, with estimated completion times, explanation, and uncertainty. Distinguish near ties.
3. Optimize total time to selected goal, not immediate damage alone. User may switch goals (damage, floor/obelisk/unlock, production), and planner should consider helpful intermediate objectives.
4. Search upgrade sequences with default 5-step lookahead. Adaptively deepen to 10–20 or beyond when near ties or delayed payoff justify it; use computational limits and efficient search.
5. Prestige is a candidate action, including no prestige and multiple prestiges (default search up to two), evaluating reset losses, permanent gains, recovery time, delayed prestige and overall time to goal. Recommendation only; user executes in game.
6. Model currencies, crafting, mining, bombs, drones, farming floors, resource conversion, upgrade affordability and changing production rates. Automatically choose farming strategy.
7. Respect daily AVERAGE play schedule: active hours, unattended game-running hours, and offline/closed hours. Active play is a hard availability constraint, not a target to increase. Compare active-only tactics with passive alternatives when relevant; do not recommend playing beyond allowance.
8. Default free resource spending, with optional resource locks/minimum reserves. Saving may be optimal.
9. Fresh save import each planning session; simulate purchases internally without repeated imports. Goals/preferences should persist when feasible.
10. Calibration should be optional and low-friction. Sequential saves may estimate rates but purchases/crafting distort net deltas.
11. Model diagnostics should flag verified formulas, estimates, missing mappings, and prediction-versus-observation discrepancies. Never fabricate precise results.
12. Browser first, mobile/desktop usable, local computations/background workers where needed. Separate formulas/optimization engine from UI.

## Outstanding technical risks
- Validate game formulas and upgrade costs against saves/workbooks.
- Decode save array fields and identify resource balances correctly.
- Resolve contract bonus discrepancies and prestige mechanics.
- Build and validate production models for active, unattended, offline, and floor-specific farming.
- Benchmark adaptive search; distinguish estimates from verified outputs.
- Inspect GitHub repository contents and reconcile with prior prototype and project reference.

## Next steps, in order
1. Inventory repository files and locate earlier prototype code in project files.
2. Create tested save parser with explicit unknown-field handling.
3. Port verified formulas and compare outputs with known save values.
4. Add resource/farming model and time-to-afford estimates.
5. Add multi-step optimization, prestige actions, confidence flags.
6. Build UI, test against successive real saves, log discrepancies.

## Continuity protocol
At the start of a new session, read this baseline, current GitHub code, and the master reference before asking the user to repeat requirements. Update this document and a development log after meaningful changes. State clearly what is implemented, tested, unverified, and planned. Do not imply work continues between sessions unless an actual scheduled or delegated task is running.
