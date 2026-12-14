# Phase 2 · Workshop replay

Run `node tools/replay-workshop.mjs` from the repository root with Node 22 or later. It runs a fictional scenario from workshop-example.js. Read initial, then steps in order. Each snapshot shows elapsed real hours, floor, separate ore and bar balances, Workshop level and pickaxe damage. finalRates shows the selected production profile after the last action.

To supply your own scenario, pass a path to a local JSON object containing config and actions matching the example. Keep inputs and output private. A game export alone cannot supply the required balances, accessible floors, rates and unlocks. Missing required values stop the replay. Keep allowCandidate explicit. The wiki-floor and workbook-cumulative-round price variants conflict. Neither is game-verified. The synthetic example uses arbitrary rates and zero action durations.

The replay covers floors 15–18, Topaz, Obsidian, Demonite and one World 1 upgrade. It follows supplied actions. It does not choose the best route or replace the browser planner. The next integration is a bounded search adapter that replays candidate actions against the same state and compares elapsed time to a greedy baseline.

## Sources and refresh

Adapted from simulator-p2 at f71bfce3054e922f23ccc3cd75033148055b4365. See [scenario inputs](SIMULATOR_P1.md) and [mining assumptions](SIMULATOR_P2.md). These are experimental software models. Keep the later simulator-p5 branch separate when comparing implementations.

Run `node tools/catalog.mjs record costs:7963:8` to inspect the pinned World 1 evidence. Row 21 has the same name and different currencies. Run `node tools/workshop.mjs` after reviewing source changes, then `node tools/catalog.mjs build` and `node --test`. The small generated ES module allows browser imports without filesystem access. It carries the source record, revision, base cap, scale and currency vector under the [wiki terms](wiki/NOTICE.md). The effective cap and unlock state still come from explicit scenario inputs. Floor pairs and recipe costs come from floor-economy.js.
