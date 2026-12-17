import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {coalTargets,coalBill} from './coal-investment.js'
import {generatorFixture,prototypeFixture} from './prototype-fixture.js'
import {runAccountPlan} from './account-prototype.js'
import {importAccount,prepareAccountSimulation} from './account-import.js'
import {createSliceSimulator} from './event-simulator.js'
import {planAutomatically} from './autonomous-planner.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9*Math.max(1,b),a+' != '+b)
const simFor=f=>createSliceSimulator(prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario))
function example(id='coalCapacity',target=2,level=4,owned=0){
 const f=generatorFixture()
 f.goal={kind:'coalUpgrade',id,target}
 Object.assign(f.scenario.generatorOnly,{level,coalUpgrades:{[id]:owned}})
 f.accountOptions.balances={Coal:0,Gems:30,Fuel:0}
 f.search={depth:15,beamWidth:40,horizonHours:36,maxTotalTransitions:5000}
 return f
}
const blocked=result=>[...(result.readiness?.missing??[]),result.search?.reason,...(result.search?.diagnostics?.blocked??[])].filter(Boolean).join(' ')

test('Direct Coal targets match all 16 gated rows and linear price records',()=>{
 const rows=readFileSync('wiki/costs/7850.jsonl','utf8').trim().split('\n').map(JSON.parse)
 const gates=readFileSync('wiki/pages/160.txt','utf8').split('\n')
 assert.equal(Object.keys(coalTargets).length,16)
 assert.deepEqual(Object.values(coalTargets).map(t=>t.row),Array.from({length:16},(_,i)=>20+i))
 for(const [id,t] of Object.entries(coalTargets)){
  const row=rows[t.row-1],line=gates[t.gateLine-1]
  assert.equal(row.heading,t.name)
  assert.equal(row.scaling_type_raw,'linear')
  assert.equal(t.base,Number(row.currencies[0].base_cost_raw))
  assert.equal(t.scaling,Number(row.cost_scaling_raw))
  assert.equal(t.cap,Number(row.max_level_raw))
  assert.ok(line.includes('CoalUpgrades_'))
  assert.equal(line.split('||').at(-1).trim(),id==='coalProduction'?'{{NA}}':String(t.gate))
  const f=example(id,1,t.gate)
  f.scenario.generatorOnly.additiveCapacity=t.base
  f.accountOptions.balances.Coal=t.base
  const result=runAccountPlan(f)
  assert.equal(result.status,'goal-reached',id+' '+blocked(result))
  assert.equal(result.best.finalCoalLevel,1)
  assert.equal(result.evidence.coalTarget.source,t.source)
  assert.equal(result.evidence.coalTarget.effect,['coalProduction','coalCapacity'].includes(id)?'candidate effect':'purchase only')
  assert.deepEqual(result.best.steps[0].changes,{Coal:-t.base})
 }
})

test('Spend once per level, including overrides and the confirmed suit cap',()=>{
 assert.deepEqual(coalBill('suitUpgradeCap',0,4,4).steps.map(x=>x.coal),[20000,40000,37500,50000])
 assert.equal(coalBill('coalProduction',2,4).coal,3500)
 assert.throws(()=>coalBill('suitUpgradeCap',0,3),/cap/i)
 const f=example('suitUpgradeCap',3,15,2)
 f.scenario.generatorOnly.additiveCapacity=50000
 f.accountOptions.balances.Coal=40000
 assert.match(blocked(runAccountPlan(f)),/cap/i)
 f.scenario.generatorOnly.confirmedSuitCap=3
 assert.equal(runAccountPlan(f).best.steps[0].changes.Coal,-37500)
})

test('Generator gate, Fuel batch, two ranks and final storage replay in order',()=>{
 const f=example(),before=structuredClone(f),result=runAccountPlan(f)
 assert.equal(result.status,'goal-reached',blocked(result))
 const sim=simFor(f)
 for(const route of [result.search.greedy,result.search.beam]){
  assert.ok(route.reached)
  const {state}=sim.replay(route.commands)
  assert.equal(state.support.generatorLevel,5)
  assert.equal(state.support.coalLevels.coalCapacity,2)
  assert.equal(state.support.fuelItems,0)
  assert.equal(state.support.gems,0)
  near(state.support.coal,0)
  near(sim.production(state).supportPlan.coalCapacity,6150)
 }
 near(result.best.elapsedHours,300/160+3000/200)
 assert.deepEqual(result.best.commands.filter(c=>c.id).map(c=>c.id),['generatorLevel','coalCapacity','coalCapacity'])
 assert.deepEqual(f,before)
})

test('Coal, Fuel and Gem reserves stay intact after every command',()=>{
 const f=example('fuelDuration',1,2)
 f.accountOptions.balances={Coal:950,Fuel:2,Gems:25}
 f.search.reserves={Coal:150,Fuel:1,Gems:20}
 const sim=simFor(f),plan=runAccountPlan(f)
 assert.equal(plan.best.elapsedHours,0)
 assert.equal(plan.best.commands.find(c=>c.type==='makeFuel').count,1)
 for(const s of sim.replay(plan.best.commands).trace){
  for(const [k,v] of Object.entries(f.search.reserves))assert.ok(sim.wallet(s)[k]>=v)
 }
 f.accountOptions.balances.Gems--
 assert.equal(runAccountPlan(f).best,null)
})

test('A missing mandatory price blocks only the dependent goal',()=>{
 const f=example('droneXP',1,10)
 f.accountOptions.balances={Coal:10000,Fuel:9999,Gems:9999}
 const result=runAccountPlan(f)
 assert.equal(result.status,'blocked-by-information')
 assert.match(blocked(result),/level 11/i)
 f.scenario.generatorOnly.level=12
 assert.equal(runAccountPlan(f).best.finalCoalLevel,1)
 const alt=example('coalProduction',1,10)
 alt.accountOptions.balances.Coal=500
 assert.equal(runAccountPlan(alt).best.elapsedHours,0)
})

test('Absent ranks, invalid targets, locked ranks and duplicate config cannot be guessed',()=>{
 for(const change of [
  f=>delete f.scenario.generatorOnly.coalUpgrades.coalCapacity,
  f=>f.scenario.generatorOnly.coalUpgrades.coalCapacity=null,
  f=>f.scenario.generatorOnly.coalUpgrades.coalCapacity=1,
  f=>f.scenario.generatorOnly.coalUpgrades.fuelSave=0,
  f=>f.goal.id='constructor',f=>f.goal.target=26,f=>f.goal.target=1.5,f=>f.goal.target=0
 ]){
  const f=example()
  change(f)
  assert.equal(runAccountPlan(f).status,'blocked-by-information',String(change))
 }
 const f=example('coalProduction',2,2,3)
 assert.deepEqual(runAccountPlan(f).best.commands,[])
})

test('Three generator gates share one funded batch and report specific budget shortfalls',()=>{
 const f=example('fuelSave',1,5)
 f.accountOptions.balances={Coal:3400,Fuel:0,Gems:190}
 f.search={depth:5,beamWidth:20,horizonHours:0}
 const plan=runAccountPlan(f)
 assert.deepEqual(plan.best.commands.map(c=>c.id??c.count),[38,'generatorLevel','generatorLevel','generatorLevel','fuelSave'])
 assert.equal(plan.best.finalGeneratorLevel,8)
 assert.equal(plan.best.finalCoalLevel,1)
 f.search.depth=3
 assert.match(blocked(runAccountPlan(f)),/At least 4 purchase actions/)
 f.search.depth=5
 f.accountOptions.balances.Gems--
 assert.match(blocked(runAccountPlan(f)),/1 more Gem after reserves/)
})

test('A larger generator can beat saving Coal even after the gate is met',()=>{
 const f=example('coalProduction',1,5)
 f.accountOptions.balances={Coal:0,Fuel:9,Gems:0}
 const {best,search:{greedy,beam}}=runAccountPlan(f)
 assert.equal(best.commands[0].id,'generatorLevel')
 assert.ok(beam.elapsedHours<greedy.elapsedHours)
 near(greedy.elapsedHours,500/200)
 near(beam.elapsedHours,500/240)
 f.search.reserves={Fuel:9}
 const saved=runAccountPlan(f)
 near(saved.best.elapsedHours,greedy.elapsedHours)
 assert.equal(saved.best.finalGeneratorLevel,5)
 assert.equal(saved.best.finalCoalLevel,1)
})

test('A missing optional generator price leaves capacity investment available',()=>{
 const f=example('fuelSave',7,10,6)
 f.accountOptions.balances={Coal:10000,Gems:0,Fuel:0}
 f.search.reserves={Coal:100}
 const blockedPlan=runAccountPlan(f)
 assert.equal(blockedPlan.best,null)
 assert.match(blocked(blockedPlan),/capacity/i)
 assert.match(blocked(blockedPlan),/level 11/i)
 f.scenario.generatorOnly.coalUpgrades.coalCapacity=0
 const result=runAccountPlan(f)
 assert.equal(result.best.finalCoalLevel,7)
 assert.deepEqual(result.best.commands.filter(c=>c.id).map(c=>c.id),['coalCapacity','fuelSave'])
 near(result.best.elapsedHours,1600/400)
 const end=simFor(f).replay(result.best.commands).state
 near(end.support.coal,100)
})

test('A timed Coal purchase waits through an inactive block even with enough stock',()=>{
 const f=example('coalProduction',1,4)
 f.accountOptions.balances={Coal:500,Gems:0,Fuel:0}
 f.scenario.schedule={active:1,unattended:1,startHour:1-1/3600}
 f.scenario.generatorOnly.buySeconds=2
 const result=runAccountPlan(f)
 near(result.best.elapsedHours,23+3/3600)
 assert.equal(result.best.commands.at(-1).id,'coalProduction')
 assert.equal(runAccountPlan({...f,search:{...f.search,horizonHours:23}}).best,null)
 const sim=simFor(f)
 assert.equal(planAutomatically({sim,goal:f.goal,allowSupport:false}).best,null)
 assert.throws(()=>planAutomatically({sim,goal:f.goal,allowSupport:false,incumbentCommands:result.best.commands}),/support policy/)
})

test('Joint scenario can claim passive Gems for a prerequisite without double credit',()=>{
 const f=prototypeFixture()
 const cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario)
 const g=example('coalCapacity',1,4)
 g.accountOptions.balances={Coal:1050,Gems:0,Fuel:5}
 const {support}=prepareAccountSimulation(importAccount(g.exportData,g.accountOptions),g.scenario)
 const balances={...cfg.balances,'Item chests':0,'Relic chests':0,'Skill bits':0}
 const passive={allowCandidate:true,bankPolicy:'stop-at-cap-reset',extraRewardProcs:'disabled',jointRewardPolicy:'passive-exclusive',
  bankCap:2,banked:1,cooldownGameSeconds:600,progressGameSeconds:0,bankingEnabled:{active:false,unattended:false,offline:false},
  gemsPerClaim:5,relicChance:.1,bonusRelicChance:0,skillBitChance:.1,offlineChests:true,chronokeeper:false,offlineChestClock:'game-hour',claimSeconds:0}
 const rows=[{mode:'active',equipped:[],powered:[],fireRates:{},minDamage:0,status:'synthetic',conditions:{droneFuelDurationMultiplier:1},prePenaltyRates:balances}]
 const sim=createSliceSimulator({...cfg,balances,resourceScope:Object.keys(balances),accessibleFloors:[16],profiles:undefined,
  jointProfiles:{16:rows},support,supportActionSeconds:0,passive,workshopUnlocked:false})
 const plan=planAutomatically({sim,goal:g.goal,horizonHours:0,depth:4})
 assert.deepEqual(plan.best.commands.map(c=>c.id??c.type),['claimFreebies','makeFuel','generatorLevel','coalCapacity'])
 const {state,trace}=sim.replay(plan.best.commands)
 assert.equal(sim.wallet(trace[0]).Gems,5)
 assert.equal(sim.wallet(state).Gems,0)
 assert.equal(state.support.coal,0)
 assert.equal(state.support.coalLevels.coalCapacity,1)
 assert.equal(Object.hasOwn(state.balances,'Gems'),false)
 assert.equal(planAutomatically({sim,goal:g.goal,horizonHours:0,reserves:{Fuel:1}}).best,null)
})
