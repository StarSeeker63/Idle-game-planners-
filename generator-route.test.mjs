import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {generatorBill} from './generator-model.js'
import {importAccount,prepareAccountSimulation} from './account-import.js'
import {runAccountPlan} from './account-prototype.js'
import {createSliceSimulator} from './event-simulator.js'
import {planAutomatically,discoverActions} from './autonomous-planner.js'
import {prototypeFixture,generatorFixture as fixture} from './prototype-fixture.js'
import {createSupportClock} from './support-system.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9*Math.max(1,Math.abs(b)),a+' != '+b)
const goal={kind:'generatorLevel',target:7}
const makeSim=f=>createSliceSimulator(prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario))

test('Only the literal target prices from Drones/Costs rev32835 can enter a bill',()=>{
 const row=JSON.parse(readFileSync('wiki/costs/7850.jsonl','utf8').trim().split('\n')[18])
 const display=row.named_arguments.find(a=>a.key==='overrideLevel').value
 const known=new Map(display.split(',').map(pair=>{
  const [level,value]=pair.split('=')
  return [Number(level),value.endsWith('k')?Number(value.slice(0,-1))*1000:Number(value)]
 }))
 for(let level=2;level<=40;level++){
  const bill=generatorBill(level-1,level)
  if(known.has(level))assert.equal(bill.fuel,known.get(level))
  else {assert.equal(bill.fuel,null);assert.equal(bill.missingLevel,level)}
 }
 assert.equal(generatorBill(5,7).fuel,21)
 assert.equal(generatorBill(8,14).missingLevel,11)
 assert.equal(generatorBill(9,8).fuel,0)
 for(const n of [0,null,1.2,Infinity])assert.throws(()=>generatorBill(5,n),/generator/i)
})

test('Two upgrades spend Fuel once, reprice production and replay without mining inputs',()=>{
 const f=fixture(),original=structuredClone(f)
 const result=runAccountPlan(f)
 assert.equal(result.status,'goal-reached',JSON.stringify(result.readiness))
 assert.equal(result.best.finalGeneratorLevel,7)
 near(result.best.elapsedHours,400/200+600/240)
 const sim=makeSim(f)
 for(const route of [result.search.greedy,result.search.beam]){
  assert.ok(route.reached)
  const {state,trace}=sim.replay(route.commands)
  assert.equal(state.support.generatorLevel,7)
  assert.equal(sim.wallet(state).Gems,0)
  assert.equal(sim.wallet(state).Fuel,0)
  near(sim.production(state).supportPlan.coalCapacity,7150)
  assert.ok(trace.every(s=>s.support.coal>=0&&s.support.fuelItems>=0))
 }
 assert.ok(result.search.beam.elapsedHours<=result.search.greedy.elapsedHours)
 assert.deepEqual(f,original)
})

test('Existing fuel, Hephaestus and reserves reduce only the missing batch',()=>{
 const f=fixture()
 Object.assign(f.accountOptions.balances,{Fuel:5,Coal:820,Gems:120})
 f.scenario.generatorOnly.hephaestusDiscount=true
 f.search.reserves={Fuel:2,Coal:100,Gems:30}
 const sim=makeSim(f)
 const options=discoverActions(sim,sim.initial,goal,f.search)
 assert.ok(options.actions.some(a=>a.events[0].type==='makeFuel'&&a.events[0].count===18))
 const plan=runAccountPlan(f)
 assert.equal(plan.best.elapsedHours,0)
 assert.deepEqual(sim.wallet(sim.replay(plan.best.commands).state),{Fuel:2,Coal:100,Gems:30})
 f.accountOptions.balances.Gems--
 assert.equal(runAccountPlan(f).best,null)
})

test('A short active window defers spending, discrete production keeps phase and honors offline cap',()=>{
 const f=fixture()
 f.goal={kind:'generatorLevel',target:6}
 f.scenario.schedule={active:1,unattended:1,startHour:1-1/3600}
 f.search.horizonHours=25
 f.accountOptions.balances={Coal:445,Gems:45,Fuel:0}
 Object.assign(f.scenario.generatorOnly,{buySeconds:2,model:'source-cycle-discrete',initialCycleProgress:.5})
 const sim=makeSim(f)
 const p=planAutomatically({sim,goal:f.goal,...f.search})
 near(p.best.elapsedHours,23+3/3600)
 assert.ok(sim.replay(p.best.commands).trace.some(s=>s.offlineUsed>0))
 assert.equal(planAutomatically({sim,goal:f.goal,...f.search,horizonHours:23}).best,null)
 assert.equal(planAutomatically({sim,goal:f.goal,...f.search,allowSupport:false}).best,null)
 f.scenario.schedule.startHour=23
 f.scenario.generatorOnly.runs.offline=true
 f.scenario.initialOfflineGameHours=0
 const start=makeSim(f)
 f.scenario.initialOfflineGameHours=start.production(start.initial).untilCap
 const capped=makeSim(f)
 const next=capped.step(capped.initial,1).state
 assert.equal(next.support.coal,445)
 assert.equal(next.support.coalCycleProgress,.5)
 near(runAccountPlan(f).best.elapsedHours,1+47/3600)
})

test('Unknown prices and omitted or conflicting account values never become free purchases',()=>{
 const f=fixture()
 f.goal={kind:'generatorLevel',target:13}
 const result=runAccountPlan(f)
 assert.equal(result.status,'blocked-by-information')
 assert.match(result.search?.reason??result.readiness.missing.join(' '),/level 11/i)
 for(const mutate of [
  x=>delete x.accountOptions.balances.Gems,
  x=>delete x.scenario.generatorOnly.level,
  x=>delete x.scenario.generatorOnly.additiveCapacity,
  x=>delete x.scenario.generatorOnly.confirmedFuelUnlocked,
  x=>x.exportData.stats.obelisk_level=17,
  x=>x.scenario.generatorOnly.startingCycleSeconds=85,
  x=>x.scenario.generatorOnly.startingCapacityMultiplier=2,
  x=>delete x.exportData.stats.coal_generation_seconds
 ]){
  const x=fixture();mutate(x)
  assert.equal(runAccountPlan(x).status,'blocked-by-information',String(mutate))
 }
 f.goal={kind:'generatorLevel',target:5}
 assert.equal(runAccountPlan(f).best.elapsedHours,0)
})

test('Fuel crafting can span multiple capacity stops without creating Coal or Gems',()=>{
 const f=fixture()
 f.goal={kind:'generatorLevel',target:20}
 f.scenario.generatorOnly.level=19
 f.accountOptions.balances={Coal:0,Fuel:0,Gems:7475}
 f.search={depth:20,beamWidth:25,horizonHours:110}
 const result=runAccountPlan(f)
 assert.equal(result.status,'goal-reached')
 near(result.best.elapsedHours,74750/760)
 const batches=result.best.commands.filter(e=>e.type==='makeFuel')
 assert.ok(batches.length>=4)
 assert.equal(batches.reduce((n,e)=>n+e.count,0),1495)
 const sim=makeSim(f)
 for(const s of sim.replay(result.best.commands).trace){
  assert.ok(s.support.coal>=0&&s.support.coal<=sim.production(s).supportPlan.coalCapacity)
 }
})

test('A rounding residue at a Coal threshold cannot delay a funded batch until the horizon',()=>{
 const f=fixture()
 f.goal={kind:'generatorLevel',target:6}
 f.accountOptions.balances.Coal=0
 f.scenario.generatorOnly.cycleSpeedMultiplier=1.09
 f.search.horizonHours=3
 const result=runAccountPlan(f)
 assert.equal(result.status,'goal-reached')
 near(result.best.elapsedHours,450/218)
 const sim=makeSim(f)
 assert.equal(sim.replay(result.best.commands).state.support.coal,0)
 f.accountOptions.balances.Coal=449.999
 f.search.horizonHours=0
 assert.equal(runAccountPlan(f).best,null)
})

test('Search can beat greedy by investing in production before a large fuel purchase',()=>{
 const f=fixture()
 f.scenario.generatorOnly.level=19
 f.accountOptions.balances={Coal:500,Fuel:0,Gems:7475}
 f.goal={kind:'generatorLevel',target:20}
 f.search={depth:20,beamWidth:40,horizonHours:110,maxTotalTransitions:6000}
 const fixed=runAccountPlan(f)
 f.scenario.generatorOnly.coalUpgrades={coalProduction:0}
 const {search:{greedy,beam,diagnostics}}=runAccountPlan(f)
 assert.ok(greedy.reached&&beam.reached)
 assert.ok(beam.elapsedHours<greedy.elapsedHours)
 assert.ok(beam.elapsedHours<fixed.best.elapsedHours)
 assert.ok(beam.commands.some(e=>e.id==='coalProduction'))
 assert.ok(diagnostics.totalAttempted<=6000)
 const sim=makeSim(f)
 for(const route of [greedy,beam]){
  const {state}=sim.replay(route.commands)
  assert.equal(state.support.generatorLevel,20)
  assert.equal(state.support.gems,0)
  assert.equal(state.support.fuelItems,0)
 }
})

test('A generator purchase opens only explicitly modeled Coal gates',()=>{
 const f=fixture()
 f.scenario.generatorOnly.level=4
 f.accountOptions.balances={Coal:1000,Fuel:6,Gems:0}
 const config=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario).support
 config.coalInvestment={model:'C01-multiplicative-pool',generatorLevel:4,buySeconds:0,levels:{coalCapacity:0}}
 const clock=createSupportClock(config)
 assert.throws(()=>clock.buyCoal(clock.initial,'coalCapacity'),/locked/)
 const upgraded=clock.buyCoal(clock.initial,'generatorLevel')
 assert.deepEqual(clock.coalQuotes(upgraded).map(q=>q.id),['coalCapacity','generatorLevel'])
 const more=clock.buyCoal(upgraded,'coalCapacity')
 assert.equal(more.coal,0)
 near(clock.plan(more,'active',16).coalCapacity,5650)
 config.coalInvestment.levels.coalCapacity=1
 assert.throws(()=>createSupportClock(config),/locked/)
})

test('Missing joint production coverage stays distinct from measured zero and independent actions survive',()=>{
 const f=prototypeFixture()
 const cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario)
 const g=fixture(),support=prepareAccountSimulation(importAccount(g.exportData,g.accountOptions),g.scenario).support
 const resource='Topaz.ore',goal={kind:'production',resource,target:1,hours:1}
 const make=rates=>createSliceSimulator({...cfg,accessibleFloors:[16],profiles:undefined,support,
  jointProfiles:{16:[{mode:'active',equipped:[],powered:[],fireRates:{},minDamage:0,status:'synthetic',prePenaltyRates:rates}]},
  supportActionSeconds:0,workshopUnlocked:false})
 const attrs={goal,depth:3,horizonHours:1}
 const missing=make({...cfg.balances,[resource]:null})
 const uncovered=planAutomatically({sim:missing,...attrs})
 assert.ok(uncovered.diagnostics.blocked.some(x=>x.includes(resource)))
 const knownZero=planAutomatically({sim:make(cfg.balances),...attrs})
 assert.equal(knownZero.best,null)
 assert.deepEqual(knownZero.diagnostics.blocked,[])
 support.generator.fuelItems=9
 const independent=planAutomatically({sim:make({...cfg.balances,[resource]:null}),goal:{kind:'generatorLevel',target:6}})
 assert.equal(independent.best.elapsedHours,0)
})
