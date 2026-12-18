import test from 'node:test'
import assert from 'node:assert/strict'
import {balanceFixture,generatorFixture,freebieFixture,prototypeFixture} from './prototype-fixture.js'
import {runAccountPlan} from './account-prototype.js'
import {importAccount,prepareAccountSimulation} from './account-import.js'
import {createSliceSimulator} from './event-simulator.js'

const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-9*Math.max(1,Math.abs(b)),a+' != '+b)
function fixture(resource,target,base=generatorFixture()){
 base.goal={kind:'resource',resource,target}
 base.search={beamWidth:25,depth:15,maxTotalTransitions:5000,horizonHours:36}
 return base
}
function checked(f){
 const copy=structuredClone(f),p=runAccountPlan(f)
 assert.deepEqual(f,copy)
 assert.equal(p.status,'goal-reached',JSON.stringify(p.readiness.missing)+' '+(p.search?.reason??''))
 const sim=createSliceSimulator(prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario))
 const {state,trace}=sim.replay(p.best.commands),id=f.goal.resource
 const wallet=sim.wallet(state)
 assert.ok(wallet[id]>=f.goal.target)
 near(state.elapsedHours,p.best.elapsedHours)
 assert.deepEqual(p.best.balance,{resource:id,target:f.goal.target,initial:f.accountOptions.balances[id],final:wallet[id]})
 assert.deepEqual(p.best.finalBalances,wallet)
 assert.equal(p.best.finalGeneratorLevel,state.support.generatorLevel)
 for(const [i,s] of trace.entries()){
  assert.equal(p.best.steps[i].balanceAfter,sim.wallet(s)[id])
  for(const [key,v] of Object.entries(f.search.reserves??{}))assert.ok(sim.wallet(s)[key]>=v)
 }
 if(p.search.direct?.reached){
  const d=sim.replay(p.search.direct.commands).state
  near(d.elapsedHours,p.search.direct.elapsedHours)
  assert.ok(sim.wallet(d)[id]>=f.goal.target)
  assert.ok(!p.search.direct.commands.some(e=>e.type==='buyCoalUpgrade'))
  assert.ok(p.best.elapsedHours<=d.elapsedHours)
 }
 assert.ok(p.search.diagnostics.totalAttempted<=f.search.maxTotalTransitions)
 return p
}

test('Saving and upgrading for Coal use identical balances, reserve floors and search limits',()=>{
 const f=balanceFixture()
 const p=checked(f)
 near(p.search.direct.elapsedHours,2.5)
 near(p.best.elapsedHours,500/240)
 assert.equal(p.best.finalGeneratorLevel,6)
 assert.equal(p.best.finalBalances.Fuel,0)
 f.search.reserves={Fuel:9,Coal:50}
 const protectedPlan=checked(f)
 near(protectedPlan.best.elapsedHours,2.5)
 assert.equal(protectedPlan.best.finalBalances.Fuel,9)
 assert.equal(protectedPlan.best.commands.length,1)
})

test('Coal observes whole cycles, fractional fluid targets and a partially consumed offline window',()=>{
 const f=fixture('Coal',56)
 f.accountOptions.balances.Gems=0
 const g=f.scenario.generatorOnly
 Object.assign(g,{model:'source-cycle-discrete',initialCycleProgress:.5})
 const d=checked(f)
 near(d.best.elapsedHours,135/3600)
 assert.equal(d.best.balance.final,60)
 g.model='source-cycle-fluid'
 f.goal.target=62.5
 near(checked(f).best.elapsedHours,12.5/200)
 f.scenario.schedule={active:1,unattended:1,startHour:23}
 g.runs.offline=true
 f.scenario.initialOfflineGameHours=0
 const sim=createSliceSimulator(prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario))
 f.scenario.initialOfflineGameHours=sim.production(sim.initial).untilCap-.25
 f.goal.target=150
 near(checked(f).best.elapsedHours,1.25)
 f.search.horizonHours=1
 assert.equal(runAccountPlan(f).best,null)
})

test('Missing generator prices block only mandatory capacity expansion',()=>{
 const f=fixture('Coal',10150)
 f.scenario.generatorOnly.level=10
 f.accountOptions.balances={Coal:10000,Fuel:0,Gems:0}
 near(checked(f).best.elapsedHours,150/400)
 f.goal.target=10500
 const p=runAccountPlan(f)
 assert.equal(p.status,'blocked-by-information')
 assert.match(p.search.reason,/capacity.*10150.*level 11/i)
 f.scenario.generatorOnly.coalUpgrades={coalCapacity:0}
 const expanded=checked(f)
 assert.equal(expanded.search.direct.reached,false)
 assert.equal(expanded.best.commands[0].id,'coalCapacity')
 assert.equal(expanded.best.finalGeneratorLevel,10)
})

test('Fuel targets count owned Fuel once and spend only unreserved Coal and Gems',()=>{
 const f=fixture('Fuel',8)
 f.accountOptions.balances={Coal:100,Fuel:3,Gems:30}
 f.search.reserves={Coal:100,Fuel:3,Gems:5}
 const p=checked(f)
 near(p.best.elapsedHours,250/200)
 assert.deepEqual(p.best.finalBalances,{Coal:100,Fuel:8,Gems:5})
 assert.deepEqual(p.best.commands.at(-1),{type:'makeFuel',count:5})
 f.scenario.generatorOnly.hephaestusDiscount=true
 near(checked(f).best.elapsedHours,1)
 f.accountOptions.balances.Gems=29
 const short=runAccountPlan(f)
 assert.equal(short.status,'insufficient-resources')
 assert.match(short.search.reason,/1 more Gem/)
})

test('Fuel batches fit available storage across refills and crafting waits for active play',()=>{
 const f=fixture('Fuel',21)
 Object.assign(f.scenario.generatorOnly,{level:1,additiveCapacity:0})
 f.accountOptions.balances={Coal:1000,Fuel:0,Gems:105}
 f.search.reserves={Coal:20}
 const p=checked(f)
 near(p.best.elapsedHours,70/40)
 assert.deepEqual(p.best.commands.filter(e=>e.type==='makeFuel').map(e=>e.count),[19,2])
 f.goal.target=1
 f.scenario.schedule={active:1,unattended:23,startHour:22}
 near(checked(f).best.elapsedHours,2)
})

test('A generator upgrade can pay back the extra Fuel consumed before the target',()=>{
 const f=fixture('Fuel',80)
 f.accountOptions.balances={Coal:0,Fuel:9,Gems:500}
 const p=checked(f)
 near(p.search.direct.elapsedHours,71*50/200)
 assert.ok(p.best.elapsedHours<p.search.direct.elapsedHours)
 assert.ok(p.best.finalGeneratorLevel>5)
 assert.equal(p.best.finalBalances.Fuel,80)
})

test('Gem targets count completed claims only, allow overshoot and avoid unrelated spending',()=>{
 const f=fixture('Gems',19,freebieFixture())
 f.search.reserves={Gems:5}
 const p=checked(f)
 near(p.best.elapsedHours,903/3600)
 assert.equal(p.best.balance.final,20)
 assert.equal(p.best.freebies.packs,3)
 assert.deepEqual(p.best.commands.map(e=>e.type),['eventWait','claimFreebies'])
 assert.equal(p.best.steps[0].balanceAfter,5)
 const g=f.scenario.generatorOnly
 g.freebies.clock='banked-only'
 const existing=runAccountPlan(f)
 assert.equal(existing.status,'insufficient-resources')
 assert.match(existing.search.reason,/9 more Gems/)
 g.freebies.banked=3
 near(checked(f).best.elapsedHours,3/3600)
 delete g.freebies
 assert.equal(runAccountPlan(f).status,'insufficient-resources')
})

test('Fuel uses actual Gem claims in the same wallet with reserves intact',()=>{
 const f=fixture('Fuel',9,freebieFixture())
 f.search.reserves={Gems:5,Fuel:4}
 const p=checked(f)
 near(p.best.elapsedHours,2103/3600)
 assert.equal(p.best.freebies.gems,25)
 assert.equal(p.best.freebies.claims,2)
 assert.equal(p.best.finalBalances.Gems,5)
 assert.equal(p.best.finalBalances.Fuel,9)
})

test('Already-met targets are immediate and unsupported, unknown or fractional item inputs stay blocked',()=>{
 for(const [id,target] of [['Coal',50],['Fuel',0],['Gems',100]]){
  const f=fixture(id,target),p=checked(f)
  assert.equal(p.best.elapsedHours,0)
  assert.equal(p.best.commands.length,0)
  delete f.accountOptions.balances[id]
  assert.equal(runAccountPlan(f).status,'blocked-by-information')
 }
 for(const [id,target] of [['Gems',1.5],['Fuel',2.5],['Coal',-1],['Coal',null],['Gold',1],['Gems',Infinity]]){
  assert.equal(runAccountPlan(fixture(id,target)).status,'blocked-by-information')
 }
 const f=fixture('Gems',10)
 f.search.reserves={Gems:106}
 assert.equal(runAccountPlan(f).status,'blocked-by-information')
})

test('Manual rates remain independent of generator accounting',()=>{
 const f=fixture('Gems',25,prototypeFixture())
 f.accountOptions.balances.Gems=5
 f.scenario.resourceScope.push('Gems')
 f.scenario.currencyRates={active:{Gems:10}}
 const p=runAccountPlan(f)
 assert.equal(p.status,'goal-reached')
 near(p.best.elapsedHours,2)
 assert.equal(p.best.finalGeneratorLevel,undefined)
 assert.equal(p.search.direct,undefined)
})

test('Crafting before unattended play frees storage for the next active window',()=>{
 const f=fixture('Fuel',22)
 f.accountOptions.balances={Coal:0,Fuel:0,Gems:110}
 f.exportData.stats.coal_generation_seconds=60
 Object.assign(f.scenario.generatorOnly,{level:1,additiveCapacity:0})
 f.scenario.schedule={active:2.5,unattended:21.5,startHour:0}
 f.search.horizonHours=24
 for(const model of ['source-cycle-fluid','source-cycle-discrete']){
  Object.assign(f.scenario.generatorOnly,{model,initialCycleProgress:0})
  const p=checked(f)
  near(p.best.elapsedHours,24)
  near(p.search.direct.elapsedHours,24)
  const crafts=p.best.steps.filter(s=>s.command.type==='makeFuel')
  assert.deepEqual(crafts.map(s=>s.command.count),[2,20])
  near(crafts[0].elapsedHours,100/60)
 }
})

test('The direct comparator shares the search limit and cannot bypass reserves or disabled support',()=>{
 const f=balanceFixture()
 f.search.additionalWidths=[3,8]
 f.search.maxTotalTransitions=150
 const p=checked(f),s=p.search
 assert.equal(s.diagnostics.totalAttempted,s.direct.attempted+s.greedy.attempted+s.beam.attempted+s.additional.reduce((n,r)=>n+r.result.attempted,0))
 f.search.allowSupport=false
 const fixed=checked(f)
 near(fixed.best.elapsedHours,2.5)
 assert.equal(fixed.best.finalBalances.Fuel,9)
 f.search.maxTotalTransitions=1
 f.goal.resource='Fuel'
 f.goal.target=11
 f.accountOptions.balances.Gems=100
 const limited=runAccountPlan(f)
 assert.equal(limited.best,null)
 assert.ok(limited.search.diagnostics.totalAttempted<=1)
 f.search.reserves={Fuel:-1}
 assert.throws(()=>runAccountPlan(f),/invalid reserve/i)
})
