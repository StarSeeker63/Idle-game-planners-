# Idle Obelisk Miner Progression Optimizer

Phase 2 began with the [experimental Workshop replay](WORKSHOP.md). Run `node tools/plan-workshop.mjs` to compare automated and greedy routes on synthetic inputs. The browser planner is unchanged.

See [DATABASE.md](DATABASE.md) for coverage, queries and [derived workbook records](workbook-evidence.json) and [missing data](missing-data.json). Use [game-index.json](game-index.json) for targeted evidence and implementation lookups. The [wiki data](wiki/NOTICE.md) is CC BY-NC-SA 4.0. See [SOURCE_GUIDE.md](SOURCE_GUIDE.md) for offline queries.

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
See [SIMULATOR_P4.md](SIMULATOR_P4.md) and [TASKS.md](TASKS.md). The local CLI supports a synthetic automatic plan demonstration: `node tools/plan-account.mjs --demo`. The browser planner is unchanged, and the simulator is not game-validated.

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

## Generator level goals

Open `experimental.html` on the local server. Select **Load generator demo**, then **Calculate plan**. The fictional level 5 to 7 example needs 21 Fuel. It compares routes on the same schedule and shows each purchase, elapsed time and balance change.

With your own export, select **Generator level**. Enter the current level, wallet, extra capacity, any additional cycle speed multiplier, discount, operating modes and real seconds per upgrade. The export can provide the cycle duration and capacity multiplier. Keep the extra speed multiplier separate from exported game speed. Confirm that Drone Fuel is unlocked. In whole-cycle mode supply the elapsed fraction of the current cycle. Choose a horizon long enough to include the next active window.

The optional Coal Production and Coal Capacity fields let search compare spending Coal now with saving it for Fuel. Leave an upgrade blank to hold its effect fixed. Enter zero only for a confirmed rank of zero. By default the isolated scenario has no additional Gem income. It excludes mining and drone spending and uses instant Fuel batches during active play. Advanced scenarios can combine generator investment with explicit support profiles.

For CLI or worker use, see `generatorFixture()` in `prototype-fixture.js`. Use `goal.kind = "generatorLevel"` with a positive integer target. The isolated setup uses `scenario.generatorOnly` and `accountOptions.balances`. Search reserves can protect Coal, Fuel and Gems. The joint setup uses `scenario.support.generator.investment` instead. Only listed target-level prices are modeled. A missing price stops that route and identifies the first affected level.

## Coal upgrade goals

In `experimental.html`, select **Load Coal demo** and **Calculate plan**. This fictional account needs generator level 5 before it can buy two Coal Capacity ranks. Open **Protect balances during the plan** to change the amounts of Coal, Fuel and Gems to keep.

For a personal plan, load your export and choose **Coal upgrade rank**. Select one of the 16 listed upgrades and enter its current and target ranks. Use zero only when you know you have never bought it. The export does not provide a reliable rank mapping. For Drone Suit Upgrade Cap above rank 2, enter the confirmed maximum rank of that upgrade. The preview lists the minimum bill and largest single price. Storage upgrades and optional investments can add to the bill. The timeline shows actual simulated spending.

- The isolated planner requires a confirmed Drone Fuel unlock. Coal Production and Coal Capacity update output and storage. The other 14 targets end at purchase. The planner makes no predictions about their effects on drones, cards, spells or other rewards.
- A missing mandatory generator price blocks the affected route. A missing optional price still permits saving Coal or buying a supported capacity increase. Increase search depth and the real-hour horizon for longer routes.
- The worker and CLI accept `{"kind":"coalUpgrade","id":"coalCapacity","target":2}`. Set the current rank in `scenario.generatorOnly.coalUpgrades`. Use `confirmedSuitCap` within `generatorOnly` for additional Drone Suit Upgrade Cap ranks. See `coalFixture()` in `prototype-fixture.js` for a complete example and `coalTargets` in `coal-investment.js` for IDs. Advanced joint profiles use `scenario.support.coalInvestment.levels` and retain the five modeled targets and their effect prerequisites.

## Optional Gems from Freebie Packs

In `experimental.html`, select **Load Freebie demo** and **Calculate plan**. The fictional account starts 20 Gems short. It waits 25 minutes for three more packs, claims four together, crafts five Fuel and reaches generator level 6 at 25 minutes 5 seconds.

For either **Generator level** or **Coal upgrade rank**, enable **Include Gems from Freebie Packs** only if you can claim all banked packs together. Enter the current pack count, ordinary Gems per pack and real seconds needed to claim the batch. Your starting Gem balance should include only spendable Gems.

- **Use existing packs only** works without a cooldown or timer reading.
- **Game seconds** and **Real seconds** allow new packs. Select eligible play modes and enter the elapsed portion of the next cooldown in matching units. The export supplies bank capacity and cooldown when known. The candidate clock pauses in disabled modes and after the offline cap. A full bank stops the timer and resets progress.
- A claim must fit within active play. It empties the bank at the start and credits the shared wallet at completion. The generator and eligible pack clock continue during the claim. Random bonuses and other rewards are excluded.

For worker or CLI use, see `freebieFixture()` in `prototype-fixture.js`. Omit `scenario.generatorOnly.freebies` to exclude this income. A plan with this option reports claims, packs, Gems collected and the ending bank in `best.freebies`.

## Coal, Fuel and Gem balance goals

Open `experimental.html`, choose **Load balance demo** and select **Calculate plan**. For the fictional account, saving from 50 to 550 Coal takes 2 hours 30 minutes. Spending nine Fuel on a generator upgrade reduces that time to 2 hours 5 minutes. Set the Fuel reserve to nine to see how protecting that stock changes the recommendation.

For a personal plan, choose **Resource balance**, then **Coal**, **Fuel** or **Gems**. With **Generator and packs**, supply your generator setup, current balances and play schedule. The target is the total on hand, including any protected units. Reserves must be present at the start and remain available after every action.

- Coal follows the selected generator clock and storage limit. Whole cycles can finish above the target.
- Fuel is made in whole batches during active play. The planner accounts for owned Fuel, Coal capacity, protected inputs, the discount selection and Gem claims.
- Gems enter this wallet only after an active Freebie Pack claim. Select **Include Gems from Freebie Packs** for new income. A full claim can put you above your target. The pack timing and payout assumptions described above still apply.

Choose **Manual rates** to keep using independent rate inputs. The two methods never combine income. The generator comparison reports ending balances and the time difference when a faster upgrade route is found. An unavailable comparison means that direct saving exceeded a modeled limit or no direct route was found within the budget.

For a worker or CLI configuration use `{"kind":"resource","resource":"Fuel","target":20}` with `scenario.generatorOnly`. See `balanceFixture()` in `prototype-fixture.js`. Inspect `best.balance`, `best.finalBalances`, each step's `balanceAfter` and `search.direct`. The search is bounded and does not prove optimality.

## Powered time for one equipped drone

In `experimental.html`, select **Load drone demo** and **Calculate plan**. The fictional Midas example starts with 100 seconds on the timer and one unused Fuel. It crafts three more, loads four in total and keeps ten Gems. It takes 33 minutes 20 seconds to accumulate 15 powered minutes, including 18 minutes 20 seconds without power.

For your own export, choose **Drone powered time** and enter the number of powered minutes you want from now on. Select and confirm one equipped suit on your current floor. Enter its remaining timer in seconds separately from the unused Fuel in your wallet. A positive fueled flag alone cannot determine the timer. The form uses the exported grade and duration multiplier when available.

- **Keep current grade** uses the same duration for every refill.
- **Simulate grade XP** needs the unlocked cap, progress within the current grade, XP multiplier and earning rules. A higher grade improves later refills. It leaves the loaded timer unchanged.

Fill in the generator settings, schedule, reserves and optional Freebie Packs as for a Fuel balance. The estimate before calculation uses today's grade. The plan can wait for resources or a better grade, craft Fuel before unattended play, or buy a generator upgrade. Dry time and time after the offline cap count toward elapsed time only. The goal allows interruptions. Other drones and their bonuses are outside this calculation.

The worker and CLI take real hours, so 15 minutes is `{"kind":"dronePower","drone":"midas","target":0.25}`. See `droneFixture()` in `prototype-fixture.js` for the matching `scenario.generatorOnly.drone`. The replay reports `best.dronePower`, `best.finalBalances` and each step's `poweredHours`, `fuelSeconds` and `grade`. These are bounded estimates with full Fuel costs and instant active refills.

## Reach a drone fuel grade

Open `experimental.html`, select **Load grade demo**, then **Calculate plan**. In this fictional example Midas starts at grade 0 with 400 XP and 100 seconds already loaded. The route earns another 8,600 XP and reaches grade 2 in 33 minutes. Waiting to load some Fuel until grade 1 lets the drone finish on eight items. Loading everything at grade 0 would take nine. The route preserves ten Gems.

For your own account choose **Drone fuel grade**, select an equipped suit and enter a positive whole target up to your unlocked cap. Enter XP gained **within your current grade**, the XP multiplier, and when the suit earns XP. Confirm whether claims and purchases allow XP. Keep unused Fuel separate from seconds left on the drone. The same generator balances, reserves, play schedule and optional Freebie Packs used for powered time apply here.

- **Minimum Fuel** assumes each second of burn earns XP and you can always delay refills until needed. It includes items you already own. **Minimum to craft** credits only the items available after reserves.
- **Fuel at current grade** estimates the items needed if you loaded them all before any grade increase, assuming continuous XP. Your schedule can require more.
- The result separates time earning XP, time powered without XP, and paused time. A step's current XP resets at each grade increase. The end of the route shows remaining timer seconds and the final balances.

Use `{"kind":"droneGrade","drone":"midas","target":2}` with `scenario.generatorOnly.drone.gradeMode` set to `"progress"` for the account worker or CLI. See `droneGradeFixture()` in `prototype-fixture.js`. The result includes `best.droneGrade`, `best.dronePower`, `best.finalBalances` and per-step `gradeXP` and `xpHours`. The model holds the XP and duration multipliers fixed. Search limits can leave a feasible route undiscovered.
