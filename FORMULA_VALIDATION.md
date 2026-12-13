# Formula validation queue (2026-12-12)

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
