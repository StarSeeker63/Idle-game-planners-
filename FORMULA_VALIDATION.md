# Formula validation queue (2026-12-12)

2026-12-13 inventory only. wiki_xml_20261213 contains 684 math tags plus 14 explicit CostTable formulas. All 529 cost calls remain unevaluated. Preserve conflicting evidence and unknowns. No model status changed.

Source: recovered Idle_Obelisk_Master_Reference.md in ChatGPT project Library. This document distinguishes calculator evidence from observed in-game validation.

## Known save states (do not merge)
- D01 export: game v2.2.62, Obelisk 33, floor 9, pickaxe damage 310732572063269.
- Earlier embedded planner snapshot: floor 60, damage about 309940419237819. Different save.
- Export coverage audit D02: 280 stats, 26 arrays, 730 array slots; only 16 slots modeled by existing v0.4.2 audit. Unknown wallet and inventories must remain unknown.

## Candidate formulas and provenance
| ID | Mechanic | Candidate rule | Status |
|---|---|---|---|
| F01 | Ore production | 60 * min(clears/game minute,48) * game speed * floor/rock/ore/income factors * proc EVs | Community-reported, verify units and cap; C05 Main/Floors/Ore Stats and C01 Orecalc |
| F02 | Independent proc EV | 1 + (n-1)*p per tier | Math identity; independence in game unverified |
| F03 | Crafting | proc EV * output * card effect / max(1,floor(base cost*cost multiplier)), adjusted for free-craft chance | Candidate, verify rounding and Transmuter separation |
| F04 | Contract reduction | 100/(100+R), relic-only R=2r | Community rule; D01 R=954 -> 100/1054 ≈ 0.09487666 |
| F05 | Completed contract damage | 1 + 0.01 * completed contracts * upgrade level | C01 Contracts!D7, stacking unresolved |
| F06 | Contract upgrade prices | C01 Contracts E7:E46 references n!EM110:FP143 | Workbook schedule recovered; raw generated-contract bar costs remain unknown |
| F07 | Bomb recharge | 3600 * game speed * recharge multiplier * EV charges / base cooldown | Candidate; capacity/overcap unknown |
| F09 | Offline production | provisional ore 0.92, veins/stars 0.85; normal crafting absent | Unverified and version-sensitive |
| F11 | Gem damage scaling | existing planner uses editable 1.2^level; research proposes triangular (L+1)(L+2)/2 | CONFLICT: no silent choice |

## Specific workbook conflicts
- Critical damage: C02 contracts!D12=0.10 vs C01 Contracts!D12=0.08.
- Rainbow floor chance: C02 contracts!D31=0.002 vs C01 Contracts!D31=0.003.
- C01 Contracts!D36 references A35 rather than its own row A36; potential source typo.
- C01 version history references game 2.2.52; D01 export game v2.2.62.

## Implementation guardrails
1. For each adopted rule record units, rounding, dependencies, source version, and checked example.
2. Distinguish source-recovered, calculator-matched, and game-observed validation.
3. No false precise ETAs for unverified rules.
4. Do not treat missing save fields as zero.
5. Keep existing v0.4.2 code as baseline until regression fixtures are available.

## Next executable milestone
Build save-based fixture and coverage report, then test F04 and the existing damage model before integrating ore and bar production. Do not invent resource balances or rates.

## Executable candidate model increment

`game-model.js` implements F02 binary expectation (math only), gated F01, F04 and F05, plus the existing v0.4.2 contract-point next-price and workshop rounded cumulative-difference models. Candidate opt-in is required; no game observation is asserted. F04 is distinct from CP upgrade cost reduction. F05 returns a bonus, not an entire damage multiplier. F01 requires caller-normalized factors, measured clears and ore/clear; offline rates are not inferred. F06 raw workbook schedules still require direct extraction/verification; baseline price reproduction is not an independent workbook test. No unverified proc stacking or over-100% chance semantics are assumed.

D01 read from the original export in the Library; lossless full export round-trip verified (280 stats, 26 arrays, 730 slots). Public regression fixture is a minimal subset of gameplay fields, not the entire save. Adapter requires explicit balance and per-mode rate input; no zero defaults. 10 test groups passed in JavaScript with plain JSON clone shim. `node --experimental-default-type=module game-model.test.mjs` reproduces the tests.

## 2026-12-13 P1 source audit
- C05 Floors A16:J19 and Ore Stats B9:E11 corroborate the four floor pairings and three recipe base costs against wiki Floors rev35180 and Craft rev29052. C01 Workshop F25 and C04 Sheet1 H21:H24/H87 corroborate the additive 3% Workshop W1 damage pool multiplied with other category factors. Workshop/Costs rev34964 lists 60/50/40 and 1.3 scale; C01 H25:H27 versus Module:CostTable rev30599 differ in rounding. Explicit price alternatives retained; no game validation claimed.
- Offline rev31039 documents ore .92, Transmuter bars .92 squared, 12 simulated gameplay hours (24 Founder), not ordinary crafting. The new isolated simulator applies these to explicit pre-penalty game-hour rates. Existing rate-inference has independent rainbow-ore EV, while Ores rev32641 describes rainbow as conditional on golden ore; unresolved discrepancy flagged for P2, not silently patched.
- Damage-to-clear-rate and per-ore yield factors remain unresolved; synthetic profiles must be labeled and explicit. No exact game ETA or direct integration claimed.

## 2026-12-13 P2 source audit
- Ores rev32641 provides 86 displayed health entries and crit/damage gates; no separate rock armor table found. Abbreviated values remain displayed precision. Health boosts appear included; explicit scenario variant retained. Floors rev35180 and C05 Floors A2:J133 agree for all 132 ore pairs and shares. Clear requirements per world documented; rounding and unlock gates remain explicit.
- Stats/Pickaxe rev29802 documents nested crit tiers, not independent rolls. New P2 uses conditional terminal distribution; old obelisk-objective.js is unchanged and still candidate independent EV. Ores rev32641 specifies rainbow ore conditional on golden ore. New P2 uses nested EV; legacy rate-inference.js unchanged. C05 Floors Y2 corroborates special floor nesting but omits rainbow ore.
- C05 Floors T86:T87 gives Cognite rainbow floor multiplier .30 vs wiki Ores .50; retain conflict. World 3/4 effective speed depends on unlocks. Fixed floor-local proc inputs explicitly required rather than silently resolving conflicting caps/normalization. P2 serial targeting, hit bounds, clocks and rate integration remain provisional; no measured clear-time data. See SIMULATOR_P2.md.

## 2026-12-13 P3 source audit
- Bombs rev35461 cooldowns corroborated by C01 Bombs E3:E19/F3:F19 relevant rows; conditional bomb crits Stats/Bombs rev30608. Bombs cannot damage Obelisks. Offline rev31039: bombs before drones, paused drones still deal damage, Mega damage mark excluded; direct bars from Transmuter only. Expected charge bank with explicit desired rates is a scenario approximation; discrete charge/cooldown, auto triggers and mark interactions unresolved.
- Drones rev35036, Stats/Drones rev31215, Drones/Costs rev32835 and Module:CostTable rev30599: fuel duration and grade effects, capped charge/fuel bookkeeping, quote schedules; C01 Drone D28/D30/D32/D33/D60/D67 corroborate selected raw effects. Midas prose 10% +1%/level and C01 D28 conflict with displayed maximum +60%; no silent resolution. Fixed grades, explicit fuel burn and coal production; no XP thresholds or global stacking assumed. Portal weights are replacements and not independent production.
- P3 whole-production profiles depend on fuel/equipment and feasible bomb rates. No independent additive clear streams, no game-observed forecast. Pickaxe radius square, actual target coverage/overcap unresolved. See SIMULATOR_P3.md.

## 2026-12-13 P4 source audit
- Guides/Working With ExportStats rev35366 Drone JSON Field Mapping: Elixir index 4, Veinseeker index 6. Corrected prior import ordering. Per-slot coverage does not imply every slot's meaning verified. D01 export has no resource wallet or highest reached floor. Retain raw and explicit unknowns, report unvalidated versions.
- Contracts rev30728, Stats/Contracts rev30955 and C01 Contracts A3/D7/D8/D13/D16: explicit known contract demand, CP price multiplier separate from demand reduction, W1 effects and cap/price schedules. Existing candidate damage pool and craft increment integrated. Actual generation and reward proc stacking remain unknown; already discounted costs not discounted twice. Contract upgrades reset on prestige.
- Obelisk rev34089: persistent HP, armor before crits, no bombs/drones damage, 30s base fight and 20min base cooldown. P4 schedules supplied combat parameters and explicit clocks; terminal expected defeat only, no granted rewards/unlocks. Joint production and real-game validation still unresolved. Calibration is one constant-condition observation, not universal formula validation.

## P5 source audit
- Upgrades rev34919, C01 Upgrades B12:E12/B16:E16, C04 Sheet1 G65:H81: regular I/II effects +10/+15% additive, XP32/48, base cap 10 + cap increases. Actual purchase quantities unavailable; observed-level quotes only. Preserve other additive contributions. No III–V Gold cost inference.
- Module:CostTable rev30599 local normalization audit 529 occurrences, 338 price-only normalized, 191 unsupported. No raw formula execution, no executable-effect coverage claim.
- Floors rev35180 base clears and conditional explicit rounding; expected online same-world progress with confirmed gates only, no actual unlock guarantee.
- Store rev34981 bank/cooldown/reward facts; explicit candidate cap/clock/mode policy and disabled extra procs. Offline rev31039 chest expectations .3/.1 per hour, Chronokeeper x2; game-vs-real clock explicit. Prestige rev34171 and Calculator:PrestigePoints rev26408 distinguish raw vs floor-then-round reward, document reset and retention preview only. No executable reset/rebuild.
- Drones rev35036/Drones/Costs rev32835 and C01 Drone D28: Midas gold gain, not ore; displayed +60% maximum conflicts with per-level +1pp prose; explicit prose-per-level. Price/debit and level profile matching implemented; no inferred gold production. Actual joint targeting and full dependency signatures still unresolved.

## P5 continuation source audit
- C01 Jason AR123:AY128 establishes actual Gem slot order, distinct from Store display order. C01 Store D10:E15 and Statmath J24,J34,C34 plus Store rev34981 document four implemented candidate Gem upgrades; explicit damage/sell pool variants and effective-cap/charge-preservation convention. Stats/Bombs rev30608 excludes Founder from ordinary capacity. No inferred cap multiplier or auto targeting.
- Sell rev27371: 86 displayed approximate base ore prices, no bar sales; explicit multiplier and rounding. Drones rev35036 and Calculator:DronePoints rev26405 differ in step/rounding description: integer-pair phase and cumulative-rounded candidate price alternatives explicit. Starting point quote required; no silent defaults.
- Drones/Costs rev32835 and Drones rev35036 base upgrade price/effect/cap/gate references connected to purchases; strict level and version/condition profile matching, no inferred stacking or observed production rate.
- Observation tool uses documented offline ore/bar penalties (Offline rev31039), explicit eligible game time, same condition/version and production-only intervals. Additional observed metrics report residuals, not game formulas. No actual measurement available.

## P5 continuation — production upgrades and grades
- C01 Contracts D10, Statmath F30, Jason AR173:AY173 and Contracts rev30728: +3% recharge in independent multiplicative pool, slot3, base22 CP/1.3/round variant. Existing aggregate preserved by ratio; actual current-game stacking remains candidate. Do not infer Workshop discount from world-upgrade bar cost reduction.
- Workshop rev34956, Workshop/Costs rev34964, C01 Workshop B19:H21/B46:H48 and Jason AR136:AY136/AR145:AY145: Plenty and Transmuter slot/cap/gate/price and raw +1 contributions. Wiki floor recurrence explicit. Matching joint rates required; no unsupported mark/transmuter yield transform.
- Drones rev35036 Fuel Grades; Calculator:DroneGrade rev27293: suit-specific base XP, triangular XP requirement, grade adds 5% base fuel duration, floor calculator duration and no retroactive increase. Explicit candidate eligible modes, fuel-consumption XP rate, cap/progress/clock assumptions; no claim of discrete observed behavior.
- Browser calibration uses same exact version/condition and production-only guards; selected floor/mode replacement in a copy. Joint passive-exclusive policy avoids duplicate reward ownership; no new game rules inferred.

## P5 continuation — suit/coal and regular World price scope
- Drones rev35036, Drones/Costs rev32835: suit unlock points/Obelisk gates and level-price tables, Minotaur explicit level15 127sp. New-suit zero-grade/zero-fuel/unequipped state is explicit candidate convention; ability and production effects require applicable profiles.
- Drones rev35036 / Drones/Costs rev32835; C01 Drone D41/D44, Statmath K76/K82: 750*l/3000*l coal prices, cap25, generator gates3/12, +1% fuel duration/+5% drone XP per level, separate multiplicative pools. Existing fuel unaffected; new duration and XP ratio modeled. No inferred fuel-save RNG or generator upgrades.
- Contracts rev30728, Stats/Crafting rev30815; C01 Contracts D14, Statmath C156/F156, Jason AR177:AY177: worldBarCost slot7, base38 CP scale1.3 round, cap3+bonus, -5pp per level separate World upgrade cost pool. Requires known undiscounted regular price, explicit rounding/minimum; no Workshop/crafting/contract-demand discount and no inferred raw price curve.
- Synthetic CI benchmark confirms 365-day resource conservation and total search budget; does not independently validate game production.

- Generator: Drones rev35036, Drones/Costs rev32835, Stats/Drones rev31215 document output equal to generator level per cycle, base 90s and production upgrade -1s (500*l Coal), capacity 1000*level*multiplier + Talos*50 and capacity upgrade +10% (1000*l Coal, generator 5 gate). Implemented explicit fluid-average candidate with supplied starting cycle, independent speed and capacity pools, additive capacity, literal displayed price overrides (explicit target-level interpretation). No extrapolation through price gaps, no claim of exact cycle phase or stacking/rounding validation, no automatic unlocks or fuel-save outcomes.

- Discrete generator alternative: source-documented coal per cycle (Drones rev35036); explicit candidate phase, stop-at-cap/reset, disabled-mode pause and retain-fraction-on-upgrade policies. Batched whole cycles, target waits use first tick and integer number of ticks, not fluid interpolation. Actual game timing/cap behavior and Elixir clock remain unverified; existing fluid option preserved.

- Natural veins: Veins rev31648 documents 21 zone rarities, research/double-spawn, conditional rainbow roll after golden and independent gleaming, separate income multiplier; Offline rev31039 gives .85 offline vein multiplier. Expected natural yield uses explicit base yield, full clears, effective stats, explicit research and minimum node bound; rejects saturation, temporary and portal effects. No inference of account research, partial clears, or RNG outcomes; no double counting through external/joint rates.

- Stars: Stargazing rev35115 (2026-12-10; 23 named stars and five floor sets each, 1/50 spawn per clear, additional Super Star at 1/100 per regular spawn event, telescope/unlock, auto-catch and fixed wish); Offline rev31039 (.85, separate camp 1/5 or following fraction of accessible rotations, wished/followed single-star collection). C06 IOM Star Gain Checklist V2.0.4 `stats` E2:G12 and E16:G26 (retrieved original from private Drive, SHA-256 c2fd6aa4b8891ab44de9f2fdda719fdd21fc3826d350cb44a579a6379c4442db) supports independent regular double/triple (1/2/3/6), super triple/10x (1/3/10/30), separate nova/giant probabilities and Novagiant combo, radiant independent roll. The literal worksheet uses 10 for Radiant while the source also documents a radiant multiplier stat and workbook custom functions accept it; explicit effective radiant multiplier is a candidate, literal cells match at 10. No external/custom functions executed; no assumed percentage clipping or above-one spawn rules. Requires complete explicit unlocked list, initial wish/follow accessibility, fixed effective multipliers and catch probabilities. Off-target follow/wish income excluded; external online rates required without a fixed wish. C01 Super Star Supergiant wrong-row conflict remains open. No game observations or dynamic upgrade/buff/rotation model.

- Lootbugs: Lootbugs rev31651 (2026-11-09), Stats/Lootbugs rev30615: base 1200 game seconds, triple spawn 1+2*min(p,1), Golden probability for free Gem offer, bank cap excludes one on-screen slot, free and paid weighted offer tables and randomized rounding of fractional quantities. Normalize each eligible pool separately, including unmodeled rewards in denominators. Free Gems = 2*30/Wfree, Item = 35/Wfree, Relic = 5/Wfree; additional golden Item = pGolden*3*wItem/Wpaid and Relic = pGolden*10/Wpaid; multiply tangible expected rewards by explicit loot multiplier. Free Cherry 20 or 0 requires explicit observed choice and unlock gate; paid Cherry disappears with Fishing; paid Item weight 18 before Obelisk 37, 14 afterward; Telescope star weight 16 before permanent 75% catch, 26 afterward, auto-catch offer 20 or 0. Archaeology seconds and Fishing ticks enter eligibility denominators but not wallets. Candidate uses expected discrete arrivals, one screen slot plus supplied bank cap, stop-at-cap/reset, explicit per-floor spawn multiplier and mode enablement, existing offline cap, fixed golden mix and active bank claim with explicit timing. Fractional bank clipping and initial golden mix are approximations; actual stochastic saturation/rounding, pause/reset, offline behavior, temporary buffs, paid offers, dynamic Bomb Bear and loot upgrade effects need observations. No automatic game mechanics inferred from unknown save fields.

- Joint vein interactions: Veins rev31648; Drones rev35036; Stats/Veins rev29813; Bombs rev35461. With source ore share s_i and portal probability p, natural contribution is (1-p) in current zone; each portal destination j<=i gets s_i*p/i, using earliest ore zone (Runite -> Stone), destination rarity/research, and portal income multiplier B*(1+g*(G*(1+r*(R*(1+a*(A-1))-1))-1)). Divide expected veins per screen by explicit nodes to check probability <=1; no extrapolation through saturation. Veinseeker effective spawn and golden-vein multiplier supplied by matched full-clear profile, including powered/unpowered and grade state; no unverified grade stacking. Offline .85 applies once. Base/income and vein quality stats remain fixed scenario inputs.
- Veinmorpher expected yield: independent per-cast morph and forced-gold probabilities, repeat across an explicitly integer number of casts before clear. For non-golden originals, track unconverted U and regular R; converted=U*m; U decreases by converted; R=(R+converted)*(1-f) for morph-then-gold or R=R*(1-f)+converted for gold-then-morph; forced-gold fraction is 1-U-R. Original golden mass g*(1-U) retains conditional rainbow, and gleaming expectation multiplies independently. Source does not establish within-cast ordering; both explicit candidate alternatives provided. Effective chances supplied (including any golden bomb upgrade), no guessed targeting or cast distribution. Active manual continuous charge model only, requires feasible fire rate=casts*clears and rejects combined Void/morph, Elixir and saturation; not exact discrete game RNG. No actual game validation.

- Fuel save: Stats/Drones rev31215; Calculator:DroneGrade rev27293 uses ceil(duration-equivalent fuel*(1-p)) for aggregate estimate; Drones rev35036 and Drones/Costs rev32835 give +1pp per Coal upgrade, price 1500*l, cap25, gate generator8. Explicit expected-debit-full-stock candidate uses fractional expected inventory after a refuel; duration increments by full attempted count, debit count*(1-p), require full batch available in current expected wallet. Additive delta from starting effective chance, reject potential modeled above-one probability. Initial stock integer, fuel craft and generator costs unchanged. No stochastic outcome or guaranteed availability; conservative legacy mode consumes all attempted units. Export percentage mapping opt-in only, unknown values not substituted. Actual batch semantics, chance saturation and observed outcomes remain unverified.
## 2026-12-14 source inventory
Workbook SHA-256 and per-book formula counts agree with the private Core register and extracts. See DATABASE.md for skill label conflicts and the Aquarium parser warning. No new accuracy evidence or change to prior verification status.
Skill slots from Export guide page 9167 lines 607-677 matched by index and exact name to page 9931. Candidate display only. Bounds from node caps. No effects applied or gameplay verification.
Skill Tree rev34987 line 3 and node table vs rev34952 data. tools/skill-catalog.mjs preserves seven gate/price conflicts and two unmatched names. Block ambiguous purchases. Parent links are provisional prerequisites. Later ranks use article prices only. No bonus applied.
Store rev34981 lines 866–869 and Skill Tree rev34987 line 3 agree on 125 Gems per Skill Point Pack. Availability, count limit and duration supplied by the scenario. Chronokeeper candidate slot 15, Skill Tree line 126, informs existing passive offline chest behavior. Effective bank cap already includes modifiers.
Chronokeeper opt-in transitions use Skill Tree rev34987 line 126, Stats/Bombs rev30608 line 146 and Offline rev31039. Existing non-Founder capacity policy and preserving charges are scenario assumptions. No gameplay comparison.
World 1 Workshop records join rev34956, cost records rev34964 and Export guide rev35366 slots 0–14 by label and position. Explicit aliases for cost names. Guide mappings are candidates. Bomb unlock chain follows unlockNextBomb references. One-time unlock caps ignore bonus levels. No new numerical effect assumptions.
GetWorkshopCap rev18530 sets +22. Comparison with Workshop rev34956 gives four unresolved differences at game indices 31–34. Export rev35366 maps indices 18–21 and 31–34 out of sequence, including Wizard at slot 45. No mapping for indices 35–36. Preserve raw prices and shared CostTable suffix definitions. Floating-point amounts are approximate.
Workshop candidate ratios from C01 Workshop F50/F60/F66/F85/F94 and Statmath M2/M24/M30, C04 Sheet1 H21:H24. Each factor is 1 + level times the per-level gain, divided by that same factor at import. World 1 pickaxe retains the existing 3% factor. W3 pickaxe 8%, W4 combined 10%, W2 and W3 bomb damage 35% and 15%, W4 recharge 0.25%. The model keeps the supplied aggregate unrounded between purchases. C04 H87 instead rounds its final total. No game validation.
Floor progress uses the existing Floors rev35180 candidate requirement convention. floor_clear_requirement_multi is treated as the effective multiplier when present. Joint clears replace standalone clears and use game-hour units. User-confirmed gates and mode eligibility only.
Production uses the minimum modeled continuous rate over the requested real-time interval, sampled at every simulator event boundary. Expected rates do not guarantee realized drops. Excludes lump rewards and manual crafting. Synthetic checks only.


## 2026-12-14 GitHub evidence workflow

The 34 derived candidates in workbook-evidence.json reuse existing tracked citations. No new workbook cells, gameplay validation or conflict resolution. See missing-data.json for limitations. Reserve accuracy comparisons for an authorized broad review after substantial system completion.

## 2026-12-17 Generator acquisition evidence

- Drones/Costs rev32835, `costs:7850:19` (line 70) supplies the Fuel overrides used in `generator-model.js`. The existing candidate reads each key as the level purchased. Targets 3–10, 13–14 and 16–26 have explicit entries. The last entry uses a displayed abbreviated value. The starting offset, inferred scaling and calculator rounding remain unresolved. Drones rev35036, `wiki/pages/160.txt` lines 296–307, describes an uncapped generator and a separate calculator expression. Do not use the table length as a game cap or interpolate prices.
- Drones rev35036 line 113 documents Drone Fuel at Obelisk 18. The generator panel in the same article lists 50 Coal and 5 Gems per Fuel, with 40 Coal under the Hephaestus discount. The discount is a separate explicit input. The Coal Upgrades table supplies generator gates. Only an explicitly supplied zero rank may become newly eligible after crossing its gate.
- Stats/Drones rev31215 and `save-schema.json` support the candidate fields `coal_generation_seconds` and `coal_capacity_multi`. Supplied values must match known export stats. Level, balances, extra capacity in Coal, additional speed factor and run modes stay explicit. The isolated scenario holds all other bonuses fixed. It uses the existing continuous or batched cycle assumptions, active-only purchases and zero-duration Fuel crafting. The first complete cycle, cap reset, pause and retained fraction remain candidate policies.
- Structural coverage includes the literal override list, gaps, debits, floating-point threshold recovery, active windows, cap stops, dynamic gates, identical-input greedy comparison and replay. No gameplay accuracy comparison was performed. Open items are in `missing-data.json` under `price:generator.level`, `clock:generator` and `save:generator`.

## 2026-12-17 Direct Coal targets

The gate table in Drones rev35036, `wiki/pages/160.txt` lines 314–344, supplies the generator requirements and listed rank caps. Coal Production has no extra gate. The existing starting generator level is 1. Line 42 documents two base Drone Suit Upgrade Cap ranks and up to five extra ranks through Dionysus. Higher ranks need a confirmed effective limit. The export's aggregate suit cap cannot establish this purchase rank.

`wiki/costs/7850.jsonl` rows 20–35 (Drones/Costs rev32835) supply the 16 Coal price records. `wikiCostAt` applies the tracked Module:CostTable rev30599 interpretation to one-based target ranks with linear scaling. Row 25 uses the literal overrides of 40,000 and 37,500 Coal at ranks 2 and 3. Rank 4 continues from the last override. The published generator table length is not a maximum account level.

The isolated scenario models the acquisitions separately from their effects. Only Coal Production and Coal Capacity modify that clock. Fuel Save affects refueling in its existing joint model and never discounts generator purchases or Fuel crafting. Other joint effects require the existing explicit drone, grade, fuel and profile models. Missing price, mapping and effect records remain in `missing-data.json`.

`coal-goal.test.mjs` checks the tracked source rows, gates, caps, partial prices, replay, clock boundaries, reserves and alternative routes with synthetic input. These are structural checks. No game or external calculator comparison was performed.

## 2026-12-17 — Freebie Pack claims for generator purchases

Store rev34981 (`wiki/pages/154.txt` lines 13, 16 and 19) describes a cooldown affected by game speed, a capped bank, optional claim-all and a base Gem reward. Lines 44–49 describe additional effects excluded here. The export fields `freebie_bank_cap` and `freebie_cooldown_seconds` provide candidate inputs. Neither the current bank and partial timer nor the final ordinary Gem payout can be established from the raw bonus field. See `save:freebie.payout` and `clock:freebie` in `missing-data.json`.

The candidate timing assumptions follow the existing passive engine and the Offline rev31039 eligibility cap. Timed modes use seconds elapsed toward the next pack. For real-second inputs, multiply both elapsed time and period by the fixed game speed before advancing the game clock. Use game-second inputs directly. Disabled periods pause the timer. Reaching capacity resets the timer and prevents overflow. Existing-packs-only mode has no timer.

During active play a claim removes the whole starting bank and takes the entered real duration. Packs earned during that duration stay banked. At completion the support wallet receives the starting count multiplied by the player-entered Gems per ordinary pack. No other Gem rates, procs or chest balances participate in the isolated model. The full joint model retains its other rewards.

`freebie-route.test.mjs` checks timing, exact spending, batching, protected balances, mode transitions, unsupported inputs and deterministic replay. These synthetic checks do not establish game accuracy.

## 2026-12-17 — Direct generator balance targets

This feature changes planning and reporting. It reuses the existing candidate generator clocks in `generator-model.js` and `support-system.js` (Drones rev35036, Stats/Drones rev31215). Drones rev35036 supplies the Fuel recipe through `generatorFuelCosts`. Generator purchases continue to use literal target-level prices from Drones/Costs rev32835, row 19. Store rev34981 and the existing Offline rev31039 candidate policy govern optional pack claims. No new production rate or payout was inferred.

For direct Fuel acquisition, the item count to craft is the positive difference between target and owned Fuel. Each input shortfall is its batch cost plus the protected input amount minus the starting input stock, floored at zero. The target itself already includes protected units. Upgrades can spend unprotected stock and the search recalculates shortages after every action. The comparison without upgrades can still craft Fuel and claim packs. Both paths obey the same clocks and action windows.

`generator-balance.test.mjs` checks the synthetic balances and costs after replay. Tests cover capped storage, whole cycles, time remaining in active play, partial offline allowance, Gem credits, purchase alternatives, missing prices, search budgets and the manual-rate path. The timing examples are software fixtures. Live game accuracy remains unverified.

## 2026-12-17 — Cumulative drone powered time

Candidate integration based on Drones rev35036 (including the burn rules in `wiki/pages/160.txt`), Stats/Drones rev31215, Floors rev35180, Calculator:DroneGrade rev27293 and the existing Offline rev31039 policy. The scenario holds the equipped suit, floor and game speed fixed. `drone-power.js` identifies floors with natural Djinnium in the floor table. The timer burns at twice the usual rate on those floors. A real hour of eligible burn consumes 3,600 × game speed × floor factor timer seconds.

The simulator splits time at depletion, grade, schedule and offline boundaries. It credits the actual duration of segments with positive burn, including eligible portions of a pack claim. Gaps count toward arrival time only. The loaded timer and wallet remain separate. The current refill estimate subtracts the timer from the remaining burn requirement, then rounds up to whole items at the current duration. A small relative tolerance avoids adding an item at a floating-point boundary.

Fixed grade uses the raw duration from `droneFuelQuote`. Grade progression uses the existing calculator XP model, selected earning modes, supplied cap and progress, and whole seconds rounded down per newly loaded item. The search recalculates needs after each event. When a grade change is possible, preflight uses at most one required refill as a lower bound so a cheaper future refill stays feasible.

The objective is minimum elapsed time within the search limits. Equal-time candidates favor fewer upgrade purchases, then fewer Fuel items loaded, fewer items crafted and fewer commands. Comparisons use the same starting stock, clock, horizon and reserves. An upgrade-free route can still craft, claim and refuel. No global optimum is guaranteed.

The scenario charges full Fuel with instant active refills. It excludes random fuel savings, suit swaps, buffs, other drones and related production effects. The timer, rounding and XP assumptions remain unverified against live gameplay. See `save:drone.timer` and `clock:drone.power` in `missing-data.json`. The synthetic tests in `drone-power.test.mjs` exercise replay and boundary behavior only.

## 2026-12-17 — Equipped drone grade targets

This integration reuses Drones rev35036, Stats/Drones rev31215, Calculator:DroneGrade rev27293, Floors rev35180 and the Offline rev31039 candidate policy. See `drone-grade.js` for per-suit XP bases, `support-system.js` for earning and refill rules, `drone-power.js` for the estimate and `event-simulator.js` for the actual grade transitions. No new game constants were added.

For a target above the current grade, `droneGradeXPBetween` sums the per-grade requirements from the current grade up to the target. The estimate subtracts current progress once. The required earning time in hours is the remaining XP divided by the XP multiplier and the timer seconds burned per real hour. A target already met requires no additional time. The account path requires a known unlocked cap, current grade and progress, explicit earning modes and the policy for claims and purchases. The listed maximum is only an upper bound on the input cap.

The minimum refill estimate assumes every second of burn earns XP. At each grade, use the loaded timer first, load only whole items needed at that grade, and carry unused seconds into the next grade. Each new item's duration uses the calculator's whole-second floor at the grade of loading. With fixed multipliers and nondecreasing durations, earlier refills cannot reduce this item count. This lower bound can rule out unfunded routes if Gem availability is bounded. It cannot prove that a route fits active windows.

The search also considers batches that cover a useful window before the next active period, including intervening burn without XP. The existing support clock determines each grade event. Power with no XP, XP-earning power, and time without burn remain separate in replay. The search compares saving, production and capacity purchases, supported generator levels and optional pack claims under the same schedule and reserves. It excludes changes to XP and Fuel duration multipliers during the route.

`drone-grade-route.test.mjs` and `tools/browser-smoke.mjs` use synthetic inputs. Offline behavior, exact XP ticks and refill rounding remain provisional. No live-game comparison was run. See `save:drone.timer` and `clock:drone.power`.
