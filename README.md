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
