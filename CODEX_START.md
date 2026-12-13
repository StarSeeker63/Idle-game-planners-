# First Codex assignment — begin here

Continue the existing Idle Obelisk Miner Progression Optimizer. Read AGENTS.md and ROADMAP.md; execute P0/P1, not the whole roadmap at once.

1. Run npm test and capture the baseline. Inspect the current model APIs and actual source bundle availability.
2. If local evidence is present, use the wiki index and C05/C01 source data to build a minimal machine-readable catalog with explicit provenance and validation statuses. Verify one complete vertical slice; do not attempt to hand-model all 529 cost entries at once. If evidence is missing, implement schema/state/event contracts and synthetic tests, using existing pinned rules only as candidates.
3. Implement a pure event-driven mining/crafting/purchase simulation that preserves separate ore/bar balances, schedule phase and uncertainty. Reuse existing search and schedule primitives as appropriate; do not silently change legacy behavior. Follow ROADMAP P1 acceptance criteria.
4. Execute tests, compare a replay against hand-calculated fixture values, and document gaps. Keep current index.html/demo.html unchanged unless a minimal compatibility fix is necessary. Add a documented test entry point and update the roadmap/log.
5. Commit to a focused development branch or present a reviewable patch/PR. Do not merge automatically. Summarize what changed, tests actually run, assumptions, and the next narrow task. No UI redesign, no broad research round, no fabricated game data.

Success is a tested first simulation loop and evidence-backed schema, not a finished full-game optimizer. Ask the user only for material information unavailable in the existing evidence.
