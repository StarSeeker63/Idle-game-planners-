# P0/P1 event simulator — first vertical slice

## Status
Experimental, independent of the existing browser planner. No production predictions are game-validated. Public code contains only derived rules and synthetic fixtures, not original private source files.

## API
Import createSliceSimulator from event-simulator.js. See event-simulator.test.mjs for a complete synthetic configuration. Catalog: simulation-catalog.js.

Required configuration:
- Explicit candidate consent; schedule (active, unattended, startHour), gameSpeed, Founder, initialOfflineGameHours if starting offline.
- Confirmed accessible subset of floors 15–18, starting floor, six known ore/bar balances, starting pickaxe damage, workshop level/effective cap/unlock confirmation.
- Explicit wiki-floor or workbook-cumulative-round workshop price variant, floor or nearest craft rounding, craftStats and each bar-card multiplier.
- For each accessible floor, sorted minDamage thresholds starting at zero. Each row specifies evidence status (synthetic, measured, provisional) and orePerGameHour per enabled play mode. These are **pre-penalty simulated-game-hour rates**, not real-hour measurements without conversion. The current narrow slice assumes equal expected yield per ore node; explicitly confirm it. If Transmuter enabled, supply separate pre-penalty per-resource bar rates. Never derive direct bars by converting mined ore twice.
- Explicit action seconds (per paid craft, switch, purchase) and mineWhileCrafting assumption. Zero means a consciously chosen instantaneous scenario. Active time is a hard limit; actions cannot straddle the end of an active block. Switching and buying pause income in this implementation.

initial is immutable. production(state) reports current mode, real-hour rates, next schedule boundary and remaining offline eligibility. step(state, maxHours, {target}) advances to the earliest of time limit, schedule boundary, offline cap or supplied wallet target. advance(state,hours) repeats event steps, bounded by 10,000 events. switchFloor, craft, quote, purchase and replay provide deterministic transitions; rejected operations leave the original state untouched. States belong to their creator. Serialize initial configuration and event commands to reproduce a path rather than transferring state objects between engines.

Crafting spends actual ore and adds expected bar output only after action completion. Paid crafts are positive integer counts; free crafting contributes geometric expected yield, not a sampled sequence. Fractional expected inventory is intentional. Offline ordinary crafting is unavailable; ore and separately supplied Transmuter bar rates have distinct modifiers. The offline cap tracks simulated game hours across split waits, resetting only after returning online. A 24h all-offline schedule does not reset it each day. Phase is stored independently of elapsed time to avoid modulo drift at fractional boundaries.

## Source evidence
- Craft wiki revision 29052 and C05 Ore Stats B9:E11: Topaz/Obsidian/Demonite base recipe costs 12/13/14.
- Floors revision 35180 and C05 Floors A16:J19: floors 15/16 Topaz/Obsidian and 17/18 Obsidian/Demonite; odd floors 80/20, even 50/50. Extracted C05 cached ore IDs, names and proportions were checked directly, not evaluated as spreadsheet functions.
- Workshop revision 34956 and Workshop/Costs 34964: W1 pickaxe damage +3%/level, prices 60 Topaz, 50 Obsidian, 40 Demonite bars, scale 1.3. Module:CostTable 30599 supplies default floor rounding; C01 Workshop H25:H27 uses differences of rounded cumulative totals. Explicit conflicting alternatives retained. C01 B25 and C04 G21 give base cap 20 plus cap bonus; C01 C25 identifies OB6. Effective cap and unlock are explicit scenario inputs.
- C01 Workshop F25 = level*0.03; C04 Sheet1 H21 = level*0.03, H24 = (1+H21)*H22*H23, H87 multiplies category factors. Reconstruct otherDamage from starting aggregate damage divided by (1+0.03*startingLevel) then recompute this pool after each purchase. Other factors held fixed. Source-corroborated calculator model, not independently game-observed.
- Offline rev 31039: 0.92 ore, 0.92 squared Transmuter bars, 12 simulated hours or 24 Founder. Game speed conversion explicitly applied to supplied game-hour rates and cap. Exact game treatment of speed/cap needs observation.

See [Workshop replay](WORKSHOP.md) for current commands and limitations.
