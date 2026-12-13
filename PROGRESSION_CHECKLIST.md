# Progression optimizer — completion checklist

Update as work is verified. Strike through a complete item only when its full acceptance criteria are met. Partial work is noted below; this does not replace TASKS.md or imply game validation.

- [ ] **Production accuracy** — Complete mining, bomb, drone, and passive resource generation formulas.
- [ ] **Upgrade economy** — Integrate remaining upgrade costs, effects, prerequisites, caps, and production dependencies.
- [ ] **Save interpretation** — Map remaining relevant stats and minimize manual inputs.
- [ ] **Optimization** — Improve adaptive lookahead, farming strategies, resource allocation, and search efficiency.
- [ ] **Progression** — Complete floor advancement, Obelisk rewards, and unlock transitions.
- [ ] **Prestige** — Implement reset mechanics, permanent bonuses, recovery time, and multi-prestige comparisons.
- [ ] **Remaining systems** — Integrate cards, relics, skill trees, pets, fishing, challenges, and later-world mechanics.
- [ ] **Interface** — Simplify account setup and present actionable recommendations with acquisition instructions and estimated completion times.
- [ ] **Validation** — Compare predictions against actual gameplay, resolve formula discrepancies, and complete regression and performance testing.

Objective: import a save, choose a goal, and determine the fastest feasible progression route within the player's daily schedule, without inventing game mechanics or requiring unnecessary manual calculations.

## Production accuracy: in progress
- Existing: schedule-aware production, ore/bar ledger, candidate mining, explicit joint bomb/drone profiles, expected passive freebies/chests.
- Completed implementation slice: source-cycle candidate generator output, coal timer and capacity upgrades, literal generator level price alternatives, preserve additive capacity; 37/37 Node regression files passed, six Python tests, CLI and benchmarks passed; still a candidate, not game-validated.
- ~~Implement batched discrete coal cycles, explicit phase/cap/pause/upgrade policies, exact candidate target waits and generator Fuel acquisition.~~ Node/Python/CLI/benchmark and Chromium runs 49159954100/49159954193 passed.
- ~~Implement 21-zone natural vein model and separate resource ledger, conditional golden/rainbow and independent gleaming expected yield, explicit clear-rate linkage and offline penalty.~~ 39/39 Node regression files, 6 Python tests, CLI and benchmarks passed; candidate not game-validated.
- ~~Implement bounded regular/Super Star income model for 23 star types and five floor sets, C06 independent expected rolls, separate catch and offline camp/follow/wish, joint ownership and search.~~ Isolated CI 49164072475 passed 48/48 Node tests, six Python, CLI and benchmarks. Candidate only; non-wish online rates still explicit external inputs.
- ~~Implement discrete expected lootbug bank, weighted free/golden tangible rewards, unlock-dependent offer probabilities, mode-aware bank timing, active claim and shared Gem wallet/search.~~ Isolated CI 49165070457 passed 55/55 Node tests, six Python, CLI and benchmarks. Candidate; no temporary/paid offers or actual stochastic/clock validation.
- ~~Implement source-backed joint Void vein routing and effective Veinseeker profile transitions, and bounded active manual Veinmorpher expected yield/charge accounting.~~ Isolated CI 49165835287 passed 66/66 Node tests, six Python, CLI and benchmarks. Candidate; combined Void/morph, exact roll order, dynamic stat effects and gameplay validation remain open.
- ~~Implement bounded expected fuel-save probability and additive Coal investment, with explicit stock policy, export normalization and replay/search.~~ Isolated CI 49166271963 passed 71/71 Node tests, six Python, CLI and benchmarks. Candidate; actual batch RNG and guaranteed availability remain open.
- Remaining: game-observed generator cycle policy and price indexing validation, further generator prices and new unlock gates, actual fuel-save batch semantics/RNG and risk-aware search, actual screen targeting/clear physics, combined Void/Veinmorpher effects, dynamic Veinseeker stat derivation, Elixir and other temporary vein effects, exact morph order/targeting, saturation and observed yield, random online star rotations/following, Starburst/Elixir and other temporary star bonuses, star saturation and observed income, lootbug clock/cap, paid offers, temporary buffs, Bomb Bear effects and observed reward validation, remaining passive generation, observation-based validation.
- Latest integrated code commit 260935f: 71/71 Node tests, 6 Python tests, CLI and benchmarks passed (run 49166375184); Chromium browser smoke passed (run 49166375203).
