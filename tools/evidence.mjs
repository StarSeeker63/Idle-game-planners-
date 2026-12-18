import {pathToFileURL} from 'node:url'
import {readFileSync, writeFileSync} from 'node:fs'
import {importAccount} from '../account-import.js'
import {regularDamageDefinitions} from '../regular-upgrades.js'
import {contractCatalog} from '../contract-system.js'
import {gemCatalog} from '../gem-upgrades.js'
import {coalCatalog} from '../coal-investment.js'
import {workshopEffects} from '../workshop-production.js'

const read = path => JSON.parse(readFileSync(path))
export function buildEvidence() {
  const phase = read('phase2.json')
  const fields = Object.keys(read('save-schema.json').fields)
  const account = importAccount({stats:Object.fromEntries(fields.map(key=>[key,null]))})
  const records = []
  function add(module, kind, id, citation, data) {
    records.push({id:kind+':'+id,module,citation,data})
  }
  for (const [id,{source,path,status}] of Object.entries(account.upgrades)) {
    if (source.includes('C01 ')) add('account-import.js','mapping',id,source,{path,status})
  }
  for (const {id,source,...data} of regularDamageDefinitions) {
    add('regular-upgrades.js','regular',id,source+' (C01 Upgrades, C04 Sheet1)',
      {...data,unit:'additive fraction per level',priceCurve:null})
  }
  for (const [id,{cell,...effects}] of Object.entries(workshopEffects)) {
    add('workshop-production.js','workshop',id,'C01 Workshop '+cell,
      {effects,unit:'linear pool increment per level'})
  }
  for (const [id,{sources,baseCap,priceKey,effect,increment,status}] of Object.entries(contractCatalog)) {
    add('contract-system.js','contract',id,sources.join('; '),{baseCap,priceKey,effect,increment,status})
  }
  for (const [id,{source,...data}] of Object.entries(gemCatalog)) {
    add('gem-upgrades.js','gem',id,source,{...data,unit:'gems per level'})
  }
  for (const [id,{source,...data}] of Object.entries(coalCatalog)) {
    if (source.includes('C01 ')) add('coal-investment.js','coal',id,source,{...data,unit:'base coal cost and fractional pool increment'})
  }
  const gaps = []
  function gap(id,reason,reference,fallback) {
    gaps.push({id,reason,reference,fallback})
  }
  for (const {id} of read('workbooks.json')) {
    gap('cells:'+id,'Full cell data unavailable','workbooks.json','Use only cited derived records and tracked rules.')
  }
  for (const {id} of regularDamageDefinitions) {
    gap('price:'+id,'Missing per-level quantity curve','regular-upgrades.js','Require a known level quote or skip purchase.')
  }
  gap('save:freebie.payout','No confirmed save mapping for banked packs, elapsed pack time or claim-all. Raw freebie_gems_bonus does not establish the final payout.','save-schema.json','Require explicit pack count, ordinary Gems per pack, claim-all and action duration. Keep random rewards and bonuses out of the generator wallet.')
  gap('clock:freebie','The exported cooldown clock, exact cap reset and which modes advance the timer are unresolved. Store rev34981 and Offline rev31039.','wiki/pages/154.txt','Allow existing packs only or require game or real seconds, elapsed time, capacity and eligible modes. Stop at capacity and apply the offline cap as a candidate policy.')
  gap('save:coal.ranks','Current Coal upgrade ranks and the effective Drone Suit Upgrade Cap rank limit have no confirmed export slots.','save-schema.json','Ask for the selected rank. Hold omitted investments fixed. Require a confirmed cap above the two base ranks (Drones rev35036 line 42).')
  gap('effects:coal.targets','The isolated scenario omits the effects of 14 Coal targets outside generator production and capacity. Joint scenarios model only the five existing upgrade effects.','coal-investment.js','Allow purchases with documented prices and gates in isolation. Do not predict additional drone, portal, card, loot or spell benefits.')
  gap('price:generator.level','Generator purchases lack reconciled Fuel prices for targets 2, 11, 12, 15 and 27 onward. Drones rev35036 line 307 and Drones/Costs rev32835 row 19 use different representations with unresolved indexing and rounding.','wiki/costs/7850.jsonl','Use only explicit target-level overrides. Stop the dependent route at the first gap. The table length is not a game cap.')
  gap('clock:generator','Exact cycle phase, Elixir timing, capacity rounding and offline mode behavior are unresolved for generator production.','wiki/pages/160.txt','Require explicit clock, speed, flat capacity and mode choices. Keep continuous average and discrete policies distinct.')
  gap('save:drone.timer','The equipped and fueled flag does not supply a positive remaining timer, grade XP progress or unlocked grade cap.','save-schema.json','Require confirmation of the equipped suit, timer seconds and grade. An equipped suit explicitly out of fuel starts empty. Require progress and cap when modeling grade XP.')
  gap('clock:drone.power','Fuel duration rounding, grade XP while paused, offline timing and fuel saving behavior remain unverified.','wiki/pages/160.txt','Count powered time only during fuel burn. For a grade target require an unlocked cap, progress, XP multiplier, earning modes and claim policy. Keep full Fuel costs and instant active refills. Use the calculator grade model as a candidate.')
  gap('save:generator','Generator level, Coal, Fuel items and Gems lack usable export mappings for purchases and balance targets.','save-schema.json','Require level and balances. Resolve cycle seconds and capacity multiplier from known stats without inferring the other fields.')
  gap('effect:gem.pickaxe','Conflicting damage scaling','FORMULA_VALIDATION.md','Keep alternative models explicit.')
  gap('table:fishing.aquarium','Malformed table','ROADMAP.md','Exclude affected rows.')
  gap('transition:prestige','Incomplete reset and rebuild semantics','TASKS.md','Keep reference projections separate from executable resets.')
  for (const row of phase.workshop.filter(r=>r.blocked)) {
    gap('blocked:'+row.id,row.blocked,'phase2.json','Skip blocked transition.')
  }
  for (const topic of phase.topics.filter(t=>t.axes.extraction==='unknown'||t.axes.source==='unknown')) {
    gap(topic.id,'Review pending for '+topic.name+' (coverage flag only)','phase2.json','Use individually cited rules where present.')
  }
  const unresolved = account.coverage.filter(x=>x.status==='unresolved').map(x=>x.key).sort()
  if (unresolved.length) {
    gap('save:fields','Unresolved importer fields','save-schema.json','Retain raw fields. Skip dependent calculations.')
    gaps.at(-1).fields=unresolved
  }
  return {
    'workbook-evidence.json':{schema:1,scope:'Selected derived candidates from tracked modules. Citations can combine workbook and wiki evidence. No raw cells or gameplay validation. Mapping slots are zero-based. See missing-data.json for conflicts.',records},
    'missing-data.json':{schema:1,policy:'Open issues only. Unknown is never zero. Continue independent work. Record further gaps in tools/evidence.mjs. Coverage flags are not exhaustive.',gaps}
  }
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  for (const [file,data] of Object.entries(buildEvidence())) writeFileSync(file,JSON.stringify(data,null,2)+'\n')
}
