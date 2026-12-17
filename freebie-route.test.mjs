import test from 'node:test'
import assert from 'node:assert/strict'
import {freebieFixture as example,coalFixture} from './prototype-fixture.js'
import {importAccount,prepareAccountSimulation} from './account-import.js'
import {createSliceSimulator} from './event-simulator.js'
import {runAccountPlan} from './account-prototype.js'

const near=(a,b)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),a+' != '+b)
const makeSim=f=>createSliceSimulator(prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario))
const modes={active:true,unattended:true,offline:true}

test('Banking changes pack count only. A timed active claim credits one wallet exactly once',()=>{
 const f=example()
 f.exportData.stats.freebie_gems_bonus=99
 const copy=structuredClone(f),sim=makeSim(f)
 const full=sim.advance(sim.initial,1500/3600)
 assert.equal(full.passive.banked,4)
 assert.equal(full.passive.progressGameSeconds,0)
 assert.equal(sim.wallet(full).Gems,5)
 assert.equal(sim.production(full).targetRates.Gems,0)
 assert.deepEqual(full.balances,{})
 const next=sim.claimFreebies(full)
 near(next.elapsedHours,1503/3600)
 assert.equal(next.passive.banked,0)
 near(next.passive.progressGameSeconds,3)
 assert.deepEqual(next.balances,{})
 assert.equal(sim.wallet(next).Gems,25)
 assert.throws(()=>sim.claimFreebies(next),/No banked/)
 assert.equal(sim.wallet(full).Gems,5)
 const plan=runAccountPlan(f)
 assert.equal(plan.status,'goal-reached')
 near(plan.best.elapsedHours,1505/3600)
 assert.equal(plan.best.freebies.claims,1)
 assert.equal(plan.best.freebies.packs,4)
 assert.equal(plan.best.freebies.gems,20)
 assert.equal(plan.best.steps.find(s=>s.command.type==='claimFreebies').changes.Gems,20)
 assert.equal(sim.wallet(sim.replay(plan.best.commands).state).Gems,0)
 assert.deepEqual(f,copy)
})

test('Turning off claims preserves the original Gem shortfall. Existing packs need no guessed clock',()=>{
 const f=example()
 delete f.scenario.generatorOnly.freebies
 assert.equal(runAccountPlan(f).status,'insufficient-resources')
 delete f.exportData.stats.freebie_bank_cap
 delete f.exportData.stats.freebie_cooldown_seconds
 f.scenario.generatorOnly.freebies={claimAll:true,clock:'banked-only',banked:3,gemsPerClaim:5,claimSeconds:3}
 assert.equal(runAccountPlan(f).status,'insufficient-resources')
 f.scenario.generatorOnly.freebies.banked=4
 const p=runAccountPlan(f)
 near(p.best.elapsedHours,5/3600)
 const sim=makeSim(f),end=sim.replay(p.best.commands).state
 assert.equal(sim.advance(end,24).passive.banked,0)
 assert.equal(end.passive.capacity,null)
})

test('Clock selection applies game speed once, keeps partial progress and can stop at an intermediate payout',()=>{
 const f=example()
 f.exportData.stats.game_speed_multi=2
 f.exportData.stats.freebie_bank_cap=100
 const sim=makeSim(f)
 const a=sim.advance(sim.initial,149/3600)
 assert.equal(a.passive.banked,1)
 const b=sim.advance(a,1/3600)
 assert.equal(b.passive.banked,2)
 near(b.passive.progressGameSeconds,0)
 const route=runAccountPlan(f)
 near(route.best.elapsedHours,755/3600)
 f.scenario.generatorOnly.freebies.clock='real-seconds'
 near(runAccountPlan(f).best.elapsedHours,1505/3600)
})

test('Coal gate uses only claimed Gems and keeps starting reserves across the route',()=>{
 const f=coalFixture()
 f.accountOptions.balances.Gems=5
 f.scenario.generatorOnly.freebies={claimAll:true,clock:'game-seconds',bankCap:3,banked:0,cooldownSeconds:600,
  progressSeconds:0,bankingEnabled:{...modes},gemsPerClaim:5,claimSeconds:2}
 const result=runAccountPlan(f)
 assert.equal(result.status,'goal-reached')
 assert.equal(result.best.finalCoalLevel,2)
 assert.equal(result.best.finalGeneratorLevel,5)
 assert.deepEqual(result.best.freebies,{claims:2,packs:6,gems:30,banked:3})
 near(result.search.beam.elapsedHours,16.875)
 assert.ok(result.search.beam.elapsedHours<result.search.greedy.elapsedHours)
 const sim=makeSim(f),{trace}=sim.replay(result.best.commands)
 for(const state of trace)for(const [k,v] of Object.entries(f.search.reserves))assert.ok(sim.wallet(state)[k]>=v)
})

test('Unknown inputs, duplicate income, impossible bank states and conflicted exports are blocked',()=>{
 for(const change of [
  (b,f)=>delete b.gemsPerClaim,b=>b.gemsPerClaim=null,b=>b.gemsPerClaim=0,b=>b.gemsPerClaim=2.5,
  b=>delete b.clock,b=>b.claimAll=false,b=>delete b.claimSeconds,b=>delete b.banked,
  b=>b.bankCap=8,b=>b.cooldownSeconds=500,b=>b.banked=5,b=>b.banked=4,b=>b.progressSeconds=600,
  b=>delete b.bankingEnabled.offline,b=>delete b.progressSeconds,
  (b,f)=>f.scenario.passive={},(b,f)=>f.scenario.currencyRates={active:{Gems:100}},
  (b,f)=>delete f.exportData.stats.freebie_bank_cap,(b,f)=>delete f.exportData.stats.freebie_cooldown_seconds
 ]){
  const f=example()
  change(f.scenario.generatorOnly.freebies,f)
  assert.equal(runAccountPlan(f).status,'blocked-by-information',String(change))
 }
})

test('Banking respects mode selection and spent offline time, then resumes with partial progress',()=>{
 const f=example()
 f.scenario.schedule={active:1,unattended:1,startHour:1}
 f.scenario.generatorOnly.freebies.bankingEnabled.unattended=false
 const paused=makeSim(f)
 assert.deepEqual(paused.advance(paused.initial,1).passive,paused.initial.passive)
 assert.throws(()=>paused.claimFreebies(paused.initial),/active play/)
 f.scenario.generatorOnly.freebies.bankingEnabled.unattended=true
 const online=makeSim(f)
 const full=online.advance(online.initial,1)
 assert.equal(full.passive.banked,4)
 assert.equal(full.passive.progressGameSeconds,0)
 assert.equal(online.wallet(full).Gems,5)
 f.scenario.schedule.startHour=23
 f.scenario.initialOfflineGameHours=0
 const offline=makeSim(f)
 f.scenario.initialOfflineGameHours=offline.production(offline.initial).untilCap-0.25
 const capped=makeSim(f)
 const end=capped.advance(capped.initial,1)
 assert.equal(end.passive.banked,3)
 near(end.passive.progressGameSeconds,0)
 assert.equal(capped.wallet(end).Gems,5)
 near(runAccountPlan(f).best.elapsedHours,1+605/3600)
 f.scenario.generatorOnly.freebies.bankingEnabled.offline=false
 near(runAccountPlan(f).best.elapsedHours,1+1505/3600)
})

test('Short windows defer claims. A partial collection before leaving can prevent a second active wait',()=>{
 const f=example()
 f.exportData.stats.freebie_bank_cap=3
 f.scenario.schedule={active:1,unattended:1,startHour:1-2/3600}
 f.search.horizonHours=24
 const sim=makeSim(f)
 assert.throws(()=>sim.claimFreebies(sim.initial),/sufficient active time/)
 const deferred=runAccountPlan(f)
 near(deferred.best.elapsedHours,23+607/3600)
 assert.ok(deferred.best.steps.find(s=>s.freebiesClaimed).elapsedHours>23)
 f.scenario.schedule.startHour=1-500/3600
 const early=runAccountPlan(f)
 near(early.best.elapsedHours,23+505/3600)
 assert.equal(early.best.freebies.claims,2)
 assert.ok(early.best.steps.find(s=>s.freebiesClaimed).elapsedHours<500/3600)
 assert.equal(early.search.beam.reached,true)
 assert.ok(!early.search.greedy.reached||early.search.greedy.elapsedHours>=early.best.elapsedHours)
})

test('Banking batches many ticks into one wait and only collects an existing deficit',()=>{
 const f=example()
 f.exportData.stats.freebie_bank_cap=200
 f.exportData.stats.freebie_cooldown_seconds=2
 const packs=f.scenario.generatorOnly.freebies
 Object.assign(packs,{banked:0,progressSeconds:0,gemsPerClaim:1})
 f.search.depth=4
 const plan=runAccountPlan(f)
 assert.equal(plan.best.commands.length,4)
 near(plan.best.elapsedHours,45/3600)
 near(plan.search.greedy.elapsedHours,plan.search.beam.elapsedHours)
 assert.deepEqual(plan.best.freebies,{claims:1,packs:20,gems:20,banked:2})
 assert.equal(plan.best.steps[1].freebiesClaimed,20)
 assert.equal(plan.best.steps[1].bankedAfter,1)
 f.accountOptions.balances.Gems=25
 const funded=runAccountPlan(f)
 assert.equal(funded.best.freebies.claims,0)
 near(funded.best.elapsedHours,2/3600)
 delete f.scenario.generatorOnly.freebies
 assert.deepEqual(runAccountPlan(f).best.commands,funded.best.commands)
})

test('The last pack before a schedule change can be collected only if the whole action fits',()=>{
 const f=example(),packs=f.scenario.generatorOnly.freebies
 Object.assign(packs,{banked:0,progressSeconds:0})
 f.accountOptions.balances.Gems=10
 f.exportData.stats.freebie_bank_cap=2
 f.search.depth=14
 f.search.horizonHours=23.5
 const withTimeLeft=seconds=>{
  f.scenario.schedule={active:1,unattended:23,startHour:1-seconds/3600}
  return runAccountPlan(f).best
 }
 const fits=withTimeLeft(603)
 assert.deepEqual(fits.steps.filter(s=>s.freebiesClaimed).map(s=>s.freebiesClaimed),[1,2])
 near(fits.steps[1].elapsedHours,603/3600)
 near(fits.elapsedHours,23+608/3600)
 const misses=withTimeLeft(602)
 assert.deepEqual(misses.steps.filter(s=>s.freebiesClaimed).map(s=>s.freebiesClaimed),[2,1])
 near(misses.elapsedHours,23+1207/3600)
})
