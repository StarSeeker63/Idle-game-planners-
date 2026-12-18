import test from 'node:test'
import assert from 'node:assert/strict'
import {droneFixture,freebieFixture,droneGradeFixture} from './prototype-fixture.js'
import {importAccount,prepareAccountSimulation} from './account-import.js'
import {createSliceSimulator} from './event-simulator.js'
import {runAccountPlan} from './account-prototype.js'
import {droneCatalog} from './support-system.js'
import {powerPreview} from './drone-power.js'
import {droneGradeRequirement} from './drone-grade.js'

const near=(x,y)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-9*Math.max(1,Math.abs(y)),x+' != '+y)
const makeSim=f=>createSliceSimulator(prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario))
function fixture(xp=200){
 const f=droneFixture()
 delete f.exportData.stats.is_drone_midas_equipped_and_fueled
 f.goal={kind:'droneGrade',drone:'midas',target:1}
 Object.assign(f.scenario.generatorOnly.drone,{gradeMode:'progress',cap:2,progressXP:3000-xp,xpMultiplier:1,
  earnModes:{active:true,unattended:true,offline:false},earnWhilePaused:false,fuelSeconds:0})
 f.search={depth:20,beamWidth:40,maxTotalTransitions:6000,horizonHours:36}
 f.accountOptions.balances={Coal:0,Fuel:1,Gems:0}
 return f
}
function checked(f){
 const copy=structuredClone(f),r=runAccountPlan(f)
 assert.deepEqual(f,copy)
 assert.equal(r.status,'goal-reached',JSON.stringify([r.readiness.missing,r.search?.reason,r.search?.diagnostics]))
 const sim=makeSim(f),{state,trace}=sim.replay(r.best.commands)
 const id=f.goal.drone,p=r.best.dronePower,g=r.best.droneGrade
 assert.equal(state.support.drones[id].grade,g.finalGrade)
 assert.ok(g.finalGrade>=f.goal.target)
 assert.equal(g.target,f.goal.target)
 assert.equal(g.cap,f.scenario.generatorOnly.drone.cap)
 near(g.earnedXP,g.requiredXP)
 near(state.elapsedHours,r.best.elapsedHours)
 near(state.dronePower.hours,p.hours)
 near(p.hours+p.idleHours,r.best.elapsedHours)
 near(p.hours,g.earningHours+g.nonEarningHours)
 assert.deepEqual(r.best.finalBalances,sim.wallet(state))
 for(const [i,s] of trace.entries()){
  near(r.best.steps[i].gradeXP,s.support.drones[id].gradeXP)
  near(r.best.steps[i].xpHours,s.dronePower.xpHours)
  for(const [k,v] of Object.entries(f.search.reserves??{}))assert.ok(sim.wallet(s)[k]>=v-1e-10)
 }
 assert.ok(r.search.diagnostics.totalAttempted<=f.search.maxTotalTransitions)
 return r
}

test('Grade goals stop at the XP event and preserve a partially loaded timer',()=>{
 const f=fixture(150)
 f.scenario.generatorOnly.drone.fuelSeconds=250
 f.search.reserves={Fuel:1}
 const r=checked(f)
 near(r.best.elapsedHours,150/3600)
 near(r.best.dronePower.remainingSeconds,100)
 assert.equal(r.best.dronePower.fuelUsed,0)
 assert.equal(r.best.droneGrade.earnedXP,150)
 assert.equal(r.best.droneGrade.initialXP,2850)
 assert.equal(r.best.droneGrade.finalXP,0)
 assert.equal(r.best.droneGrade.initialGrade,0)
 assert.equal(r.best.droneGrade.finalGrade,1)
 assert.equal(r.best.commands.length,1)
})

test('At or beyond the requested grade, the result spends nothing and keeps current progress',()=>{
 const f=fixture()
 f.exportData.stats.midas_fuel_grade=1
 const r=checked(f)
 assert.equal(r.best.elapsedHours,0)
 assert.deepEqual(r.best.commands,[])
 assert.equal(r.best.droneGrade.finalXP,2800)
 assert.equal(r.best.droneGrade.requiredXP,0)
 f.exportData.stats.midas_fuel_grade=2
 f.scenario.generatorOnly.drone.progressXP=0
 assert.deepEqual(checked(f).best.commands,[])
})

test('Grade cap, suit, XP progress and policy must be known and consistent',()=>{
 for(const edit of [
  (d,f)=>f.goal.target=3,(d,f)=>f.goal.target=1.2,(d,f)=>f.goal.target=0,
  (d,f)=>f.goal.drone='elixir',d=>d.gradeMode='fixed',d=>delete d.cap,d=>d.cap=151,
  d=>delete d.xpMultiplier,d=>delete d.progressXP,d=>d.progressXP=3000,d=>delete d.earnModes.offline,
  d=>delete d.earnWhilePaused,d=>d.confirmedEquipped=false,(d,f)=>delete f.scenario.generatorOnly.drone
 ]){
  const f=fixture()
  edit(f.scenario.generatorOnly.drone,f)
  const r=runAccountPlan(f)
  assert.equal(r.status,'blocked-by-information',String(edit))
  assert.equal(r.best,null)
 }
 const f=fixture()
 f.goal.target=3
 assert.match(runAccountPlan(f).readiness.missing.join(' '),/cap.*2/i)
})

test('Staging refills across multiple grades carries leftover seconds and saves a Fuel',()=>{
 const f=fixture(2000)
 f.goal.target=2
 const d=f.scenario.generatorOnly.drone
 d.xpMultiplier=5
 // The 5x case needs 400 then 1,200 timer seconds. With 4.9x the
 // starting grade takes nine items, but eight are enough in stages.
 f.exportData.stats.coal_fuel_duration_multi=1.002
 f.accountOptions.balances.Fuel=8
 const r=checked(f)
 near(r.best.elapsedHours,1600/3600)
 assert.equal(r.best.droneGrade.earnedXP,8000)
 assert.equal(r.best.dronePower.fuelUsed,8)
 d.xpMultiplier=4.9
 const better=checked(f)
 near(better.best.elapsedHours,8000/4.9/3600)
 assert.equal(better.best.dronePower.fuelUsed,8)
 assert.deepEqual(better.best.commands.filter(e=>e.type==='refuel').map(e=>e.count),[3,5])
 near(better.best.dronePower.remainingSeconds,3*200+5*210-8000/4.9)
})

test('XP uses the actual speed, floor burn and XP multiplier exactly once',()=>{
 const f=fixture(800)
 Object.assign(f.exportData.stats,{game_speed_multi:2,current_floor:115,worlds_unlocked:4,coal_drone_exp_multi:2})
 const d=f.scenario.generatorOnly.drone
 d.burnFactor=2
 delete d.xpMultiplier
 f.accountOptions.balances.Fuel=2
 const r=checked(f)
 near(r.best.elapsedHours,100/3600)
 assert.equal(r.best.dronePower.fuelUsed,2)
 near(r.best.droneGrade.earnedXP,800)
 d.xpMultiplier=3
 assert.equal(runAccountPlan(f).status,'blocked-by-information')
})

test('Power can burn through a mode with XP disabled, then resume XP in active play',()=>{
 const f=fixture(200)
 f.scenario.schedule={active:1,unattended:23,startHour:24-100/3600}
 const d=f.scenario.generatorOnly.drone
 d.earnModes.unattended=false
 d.fuelSeconds=250
 const r=checked(f)
 near(r.best.elapsedHours,300/3600)
 near(r.best.droneGrade.earningHours,200/3600)
 near(r.best.droneGrade.nonEarningHours,100/3600)
 near(r.best.dronePower.idleHours,0)
 assert.equal(r.best.dronePower.fuelUsed,1)
 near(r.best.steps[0].gradeXP,2800)
 f.search.horizonHours=299/3600
 assert.equal(runAccountPlan(f).best,null)
})

test('Offline XP stops at the offline cap and a dry wait earns no XP',()=>{
 const f=fixture(250)
 f.scenario.schedule={active:1,unattended:1,startHour:23}
 f.scenario.initialOfflineGameHours=0
 const d=f.scenario.generatorOnly.drone
 d.earnModes.offline=true
 d.fuelSeconds=100
 const sim=makeSim(f)
 f.scenario.initialOfflineGameHours=sim.production(sim.initial).untilCap-60/3600
 const r=checked(f)
 near(r.best.elapsedHours,1+190/3600)
 near(r.best.dronePower.idleHours,1-60/3600)
 near(r.best.droneGrade.earningHours,250/3600)
 near(r.best.steps[0].gradeXP,2810)
})

test('A claim can burn fuel without XP and the alternate policy can earn it',()=>{
 const f=fixture(202)
 const g=freebieFixture()
 Object.assign(f.exportData.stats,{freebie_bank_cap:4,freebie_cooldown_seconds:600})
 f.scenario.generatorOnly.freebies=g.scenario.generatorOnly.freebies
 f.accountOptions.balances={Coal:50,Gems:0,Fuel:0}
 const d=f.scenario.generatorOnly.drone
 d.fuelSeconds=5
 let r=checked(f)
 near(r.best.elapsedHours,205/3600)
 near(r.best.droneGrade.nonEarningHours,3/3600)
 assert.equal(r.best.freebies.gems,5)
 d.earnWhilePaused=true
 r=checked(f)
 near(r.best.elapsedHours,202/3600)
 near(r.best.droneGrade.nonEarningHours,0)
})

test('Grade routes plan early refills before unattended play and protect reserves',()=>{
 const f=fixture(600)
 f.scenario.schedule={active:1,unattended:23,startHour:1-100/3600}
 f.accountOptions.balances={Coal:110,Fuel:2,Gems:15}
 f.search.reserves={Coal:10,Fuel:1,Gems:5}
 const r=checked(f)
 near(r.best.elapsedHours,600/3600)
 assert.equal(r.best.finalBalances.Fuel,1)
 assert.equal(r.best.finalBalances.Gems,5)
 assert.equal(r.best.dronePower.fuelCrafted,2)
 f.search.reserves.Gems=6
 const blocked=runAccountPlan(f)
 assert.equal(blocked.status,'insufficient-resources')
 assert.match(blocked.search.reason,/1 more Gem/)
})

test('Investment and direct grade routes use the same starting stock and clock',()=>{
 const f=fixture(2400)
 f.accountOptions.balances={Coal:0,Fuel:2,Gems:60}
 f.scenario.generatorOnly.level=2
 const r=checked(f)
 near(r.search.direct.elapsedHours,6.25+200/3600)
 near(r.best.elapsedHours,5+200/3600)
 assert.equal(r.best.finalGeneratorLevel,3)
 assert.equal(r.best.dronePower.fuelUsed,12)
 assert.ok(!r.search.direct.commands.some(e=>e.type==='buyCoalUpgrade'))
 for(const route of [r.search.direct,r.search.greedy,r.search.beam]){
  if(route.reached)assert.equal(makeSim(f).replay(route.commands).state.support.drones.midas.grade,1)
 }
})

test('All listed suits use their own grade requirements and source duration',()=>{
 for(const [id,row] of Object.entries(droneCatalog)){
  const f=fixture()
  f.goal.drone=f.scenario.generatorOnly.drone.id=id
  f.exportData.stats[id+'_fuel_grade']=1
  f.goal.target=2
  const seconds=Math.floor(row.baseSeconds+row.secondsPerGrade)
  f.scenario.generatorOnly.drone.progressXP=droneGradeRequirement(id,1)-seconds
  const r=checked(f)
  assert.equal(r.best.dronePower.fuelUsed,1)
  near(r.best.elapsedHours,seconds/3600)
 }
})

test('A short active window can favor loading only a partial batch or deferring the refill',()=>{
 const f=fixture(600)
 f.accountOptions.balances.Fuel=3
 f.scenario.generatorOnly.drone.earnModes.unattended=false
 f.scenario.schedule={active:1,unattended:23,startHour:1-400/3600}
 const partial=checked(f)
 near(partial.best.elapsedHours,23+600/3600)
 assert.deepEqual(partial.best.commands.filter(e=>e.type==='refuel').map(e=>e.count),[2,1])
 f.scenario.schedule.startHour=1-100/3600
 const deferred=checked(f)
 near(deferred.best.elapsedHours,23+700/3600)
 near(deferred.best.droneGrade.nonEarningHours,0)
 assert.equal(deferred.best.commands[0].type,'eventWait')
 assert.equal(deferred.best.dronePower.refills,1)
})

test('No scheduled XP mode produces an actionable diagnostic',()=>{
 const f=fixture()
 f.scenario.schedule={active:0,unattended:24,startHour:0}
 f.scenario.generatorOnly.drone.earnModes.unattended=false
 const r=runAccountPlan(f)
 assert.equal(r.status,'blocked-by-information')
 assert.match(r.search.reason,/No scheduled mode earns grade XP/)
 assert.equal(r.best,null)
})

test('The demo quotes both current and staged costs, preserves Gems and beats the greedy route',()=>{
 const f=droneGradeFixture()
 const account=importAccount(f.exportData,f.accountOptions)
 const preview=powerPreview(account,f.scenario.generatorOnly.drone,f.goal.target,true)
 assert.equal(preview.xp,8600)
 near(preview.hours,1720/3600)
 assert.equal(preview.items,9)
 assert.equal(preview.minimumItems,8)
 const r=checked(f)
 near(r.search.greedy.elapsedHours,2010/3600)
 near(r.best.elapsedHours,1980/3600)
 near(r.best.dronePower.idleHours,260/3600)
 near(r.best.droneGrade.earningHours,preview.hours)
 assert.equal(r.best.dronePower.fuelUsed,8)
 assert.equal(r.best.dronePower.fuelCrafted,5)
 assert.equal(r.best.finalBalances.Gems,10)
 assert.equal(r.best.droneGrade.earnedXP,preview.xp)
 f.search.horizonHours=1979.99/3600
 assert.equal(runAccountPlan(f).best,null)
 f.search.horizonHours=1980/3600
 near(checked(f).best.elapsedHours,1980/3600)
})
