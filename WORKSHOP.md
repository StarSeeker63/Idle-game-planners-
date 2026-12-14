# Phase 2 · Workshop replay

Run `node tools/replay-workshop.mjs` from the repository root with Node 22 or later. It runs a fictional scenario from workshop-example.js. Read initial, then steps in order. Each snapshot shows elapsed real hours, floor, separate ore and bar balances, Workshop level and pickaxe damage. finalRates shows the selected production profile after the last action.

To supply your own scenario, pass a path to a local JSON object containing config and actions matching the example. Keep inputs and output private. A game export alone cannot supply the required balances, accessible floors, rates and unlocks. Missing required values stop the replay. Keep allowCandidate explicit. The wiki-floor and workbook-cumulative-round price variants conflict. Neither is game-verified. The synthetic example uses arbitrary rates and zero action durations.

The replay covers floors 15–18, Topaz, Obsidian, Demonite and one World 1 upgrade. The browser planner is unchanged.

## Automated route selection

Run `node tools/plan-workshop.mjs` for the synthetic comparison. The planner starts with the same configuration as the replay example and discovers its own actions. A successful run prints both elapsed times, the selected trace and replayable actions. A null time means that search did not reach its goal within the limits. The example uses arbitrary rates and cannot predict account progress.

For a private scenario, pass a file path as the first argument. Supply the replay's config object, a goal and optional search settings. Examples of goal objects are `{"kind":"workshop","target":2}`, `{"kind":"damage","target":106}` and `{"kind":"resource","resource":"Topaz.bar","target":30}`. Targets are absolute. Resource goals only gather or craft. Workshop and damage goals can buy successive levels of the World 1 pickaxe upgrade. Search settings default to the following values.

```json
{"depth":16,"beamWidth":40,"maxTransitions":20000,"horizonHours":720,"reserves":{}}
```

Reserves specify minimum retained balances by resource ID. Both runs use the same simulator and limits per run. Greedy keeps one state per step. Beam search keeps several, ranking goal progress, remaining material requirements, uncrafted bars, elapsed hours and useful production. Each successful sequence must reproduce the final state on replay. The fastest successful result wins. The search samples waits at resource thresholds and schedule boundaries, and crafts batches for the current quote. It can miss better routes, especially with long schedules, simultaneous production or small budgets. Increase depth for longer sequences. A limited search does not prove impossibility or optimality.

For use from JavaScript, pass `{sim:createSliceSimulator(config),goal,...search}` to `planAutomatically`. Replay `result.best.commands` with that simulator when best is present. The search was adapted from simulator-p4 at 125b91c8046b73355097d984f84444c3ddd1fc2c.

## Sources and refresh

Adapted from simulator-p2 at f71bfce3054e922f23ccc3cd75033148055b4365. See [scenario inputs](SIMULATOR_P1.md) and [mining assumptions](SIMULATOR_P2.md). These are experimental software models. Keep the later simulator-p5 branch separate when comparing implementations.

Run `node tools/catalog.mjs record costs:7963:8` to inspect the pinned World 1 evidence. Row 21 has the same name and different currencies. Run `node tools/workshop.mjs` after reviewing source changes, then `node tools/catalog.mjs build` and `node --test`. The small generated ES module allows browser imports without filesystem access. It carries the source record, revision, base cap, scale and currency vector under the [wiki terms](wiki/NOTICE.md). The effective cap and unlock state still come from explicit scenario inputs. Floor pairs and recipe costs come from floor-economy.js.
