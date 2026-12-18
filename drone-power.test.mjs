import test from 'node:test'
import assert from 'node:assert/strict'
import {generatorFixture,freebieFixture,droneFixture} from './prototype-fixture.js'
import {runAccountPlan} from './account-prototype.js'
import {importAccount,prepareAccountSimulation} from './account-import.js'
import {createSliceSimulator} from './event-simulator.js'
import {droneCatalog} from './support-system.js'

const near=(x,y)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-9*Math.max(1,Math.abs(y)),x+' != '+y)
const makeSim=f=>createSliceSimulator(prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario))
function setup(seconds=600,f=generatorFixture()){
 f.goal={kind:'dronePower',drone:'midas',target:seconds/3600}
 f.accountOptions.balances={Coal:0,Fuel:3,Gems:0}
 Object.assign(f.exportData.stats,{midas_fuel_grade:0,is_drone_midas_equipped:true,coal_fuel_duration_multi:1})
 f.scenario.generatorOnly.drone={id:'midas',confirmedEquipped:true,gradeMode:'fixed',fuelSeconds:0,burnFactor:1}
 f.search={depth:16,beamWidth:30,maxTotalTransitions:5000,horizonHours:36}
 return f
}
function checked(f){
 const copy=structuredClone(f),r=runAccountPlan(f)
 assert.deepEqual(f,copy)
 assert.equal(r.status,'goal-reached',JSON.stringify([r.readiness.missing,r.search?.reason,r.search?.diagnostics]))
 const sim=makeSim(f),{state,trace}=sim.replay(r.best.commands)
 near(state.dronePower.hours,f.goal.target)
 near(r.best.dronePower.hours,f.goal.target)
 near(r.best.elapsedHours,state.elapsedHours)
 near(r.best.dronePower.idleHours,state.elapsedHours-f.goal.target)
 assert.equal(r.best.dronePower.id,f.goal.drone)
 const d=state.support.drones[f.goal.drone]
 assert.equal(d.grade,r.best.dronePower.finalGrade)
 near(d.fuelSeconds,r.best.dronePower.remainingSeconds)
 assert.deepEqual(r.best.finalBalances,sim.wallet(state))
 let prev=sim.initial
 for(const [i,s] of trace.entries()){
  assert.ok(s.dronePower.hours>=prev.dronePower.hours)
  assert.ok(s.dronePower.hours-prev.dronePower.hours<=s.elapsedHours-prev.elapsedHours+1e-10)
  near(r.best.steps[i].poweredHours,s.dronePower.hours)
  for(const [id,v] of Object.entries(f.search.reserves??{}))assert.ok(sim.wallet(s)[id]>=v)
  prev=s
 }
 assert.ok(r.search.diagnostics.totalAttempted<=f.search.maxTotalTransitions)
 return r
}

test('A whole batch fuels a single equipped suit and stops exactly at the requested real time',()=>{
 const f=setup(550),r=checked(f)
 near(r.best.elapsedHours,550/3600)
 assert.equal(r.best.dronePower.fuelUsed,3)
 near(r.best.dronePower.remainingSeconds,50)
 assert.deepEqual(r.best.commands[0],{type:'refuel',id:'midas',count:3})
 assert.equal(r.best.finalBalances.Fuel,0)
 assert.equal(r.best.steps[0].poweredHours,0)
 assert.throws(()=>makeSim(f).replay([{type:'equip',ids:[]}]),/fixed|equipped/i)
})

test('Power already loaded is used before new Fuel and cannot be counted twice',()=>{
 const f=setup(300)
 f.scenario.generatorOnly.drone.fuelSeconds=450
 f.search.reserves={Fuel:3}
 const r=checked(f)
 assert.equal(r.best.dronePower.fuelUsed,0)
 assert.equal(r.best.dronePower.fuelCrafted,0)
 near(r.best.dronePower.initialSeconds,450)
 near(r.best.dronePower.remainingSeconds,150)
 f.goal.target=500/3600
 assert.equal(runAccountPlan(f).best,null)
 f.search.reserves.Fuel=2
 assert.equal(checked(f).best.dronePower.fuelUsed,1)
})

test('Only eligible powered time counts across depletion, a capped offline session and the next active block',()=>{
 const f=setup(400)
 f.scenario.schedule={active:1,unattended:1,startHour:23}
 f.scenario.initialOfflineGameHours=0
 f.scenario.generatorOnly.drone.fuelSeconds=300
 const s=makeSim(f)
 f.scenario.initialOfflineGameHours=s.production(s.initial).untilCap-100/3600
 const capped=makeSim(f),end=capped.advance(capped.initial,1)
 near(end.dronePower.hours,100/3600)
 near(end.support.drones.midas.fuelSeconds,200)
 assert.throws(()=>capped.supportAction(capped.initial,'refuel',{id:'midas',count:1}),/active play/)
 near(checked(f).best.elapsedHours,1+300/3600)
 f.scenario.schedule={active:1,unattended:23,startHour:23}
 const dry=checked(f)
 near(dry.best.elapsedHours,1+100/3600)
 f.search.horizonHours=1
 assert.equal(runAccountPlan(f).best,null)
})

test('Game speed and the Djinnium floor factor each apply once to fuel burn',()=>{
 const f=setup(110)
 Object.assign(f.exportData.stats,{game_speed_multi:2,current_floor:115,worlds_unlocked:4,coal_fuel_duration_multi:1.25})
 f.scenario.generatorOnly.drone.burnFactor=2
 const r=checked(f)
 near(r.best.elapsedHours,110/3600)
 assert.equal(r.best.dronePower.fuelUsed,2)
 near(r.best.dronePower.remainingSeconds,60)
})

test('Early crafting and refueling avoid a long dry period and protect the wallet',()=>{
 const f=setup(600)
 f.accountOptions.balances={Coal:110,Fuel:2,Gems:15}
 f.search.reserves={Coal:10,Fuel:1,Gems:5}
 f.scenario.schedule={active:1,unattended:23,startHour:1-100/3600}
 const r=checked(f)
 near(r.best.elapsedHours,600/3600)
 assert.equal(r.best.finalBalances.Fuel,1)
 assert.equal(r.best.finalBalances.Gems,5)
 near(r.best.finalBalances.Coal,10+200/6)
 assert.equal(r.best.dronePower.fuelUsed,3)
 assert.equal(r.best.commands.filter(e=>e.type==='refuel').length,1)
})

test('Banked Gems can fund Fuel and only burning parts of a claim count',()=>{
 const f=setup(202,freebieFixture())
 Object.assign(f.accountOptions.balances,{Coal:50,Fuel:0,Gems:0})
 f.scenario.generatorOnly.drone.fuelSeconds=2
 const r=checked(f)
 near(r.best.elapsedHours,203/3600)
 assert.equal(r.best.freebies.gems,5)
 near(r.best.dronePower.idleHours,1/3600)
 assert.deepEqual(r.best.commands.slice(0,3).map(e=>e.type),['claimFreebies','makeFuel','refuel'])
})

test('A grade boundary changes only subsequent refills',()=>{
 const f=setup(410)
 Object.assign(f.scenario.generatorOnly.drone,{gradeMode:'progress',cap:1,progressXP:2800,xpMultiplier:1,
  earnModes:{active:true,unattended:true,offline:false},earnWhilePaused:false})
 f.accountOptions.balances.Fuel=2
 const r=checked(f)
 assert.equal(r.best.dronePower.finalGrade,1)
 assert.deepEqual(r.best.commands.filter(e=>e.type==='refuel').map(e=>e.count),[1,1])
 near(r.best.elapsedHours,410/3600)
 const sim=makeSim(f),early=sim.supportAction(sim.initial,'refuel',{id:'midas',count:2})
 near(sim.advance(early,410/3600).dronePower.hours,400/3600)
 f.scenario.generatorOnly.drone.gradeMode='fixed'
 assert.equal(runAccountPlan(f).best,null)
})

test('All eleven tracked suits use their own source duration and an explicit starting grade',()=>{
 assert.equal(Object.keys(droneCatalog).length,11)
 for(const [id,row] of Object.entries(droneCatalog)){
  const f=setup(row.baseSeconds+row.secondsPerGrade)
  f.goal.drone=f.scenario.generatorOnly.drone.id=id
  f.exportData.stats[id+'_fuel_grade']=1
  f.accountOptions.balances.Fuel=1
  assert.equal(checked(f).best.dronePower.fuelUsed,1)
 }
})

test('Unknown and inconsistent inputs do not silently become a valid drone route',()=>{
 for(const change of [
  (d,f)=>delete f.exportData.stats.midas_fuel_grade,d=>delete d.fuelSeconds,d=>delete d.gradeMode,d=>delete d.burnFactor,
  d=>d.confirmedEquipped=false,d=>d.grade=5,d=>d.id='basic',d=>d.gradeMode='progress',d=>d.fuelSeconds=-1,
  d=>d.burnFactor=0,d=>d.durationMultiplier=2,(d,f)=>delete f.exportData.stats.coal_fuel_duration_multi,
  (d,f)=>f.exportData.stats.is_drone_midas_equipped=false,(d,f)=>f.exportData.stats.is_drone_midas_equipped_and_fueled=true,
  (d,f)=>f.exportData.stats.drones_suit_owned_array=[1,1,0],(d,f)=>f.goal.drone='elixir',
  (d,f)=>f.goal.target=0,(d,f)=>f.goal={kind:'resource',resource:'Coal',target:10},
  (d,f)=>delete f.scenario.generatorOnly.drone
 ]){
  const f=setup()
  change(f.scenario.generatorOnly.drone,f)
  assert.equal(runAccountPlan(f).status,'blocked-by-information',String(change))
 }
})

test('At equal finishing times the planner saves an item by waiting for a grade gain',()=>{
 const f=setup(410)
 Object.assign(f.scenario.generatorOnly.drone,{gradeMode:'progress',cap:1,progressXP:2800,xpMultiplier:1,
  earnModes:{active:true,unattended:true,offline:false},earnWhilePaused:true})
 const p=checked(f)
 near(p.best.elapsedHours,410/3600)
 assert.equal(p.best.dronePower.fuelUsed,2)
 assert.equal(p.best.finalBalances.Fuel,1)
})

test('Generator investment beats direct refueling on identical stock, clock and horizon',()=>{
 const f=setup(2400)
 f.accountOptions.balances={Coal:0,Fuel:2,Gems:60}
 f.scenario.generatorOnly.level=2
 f.search={depth:20,beamWidth:40,maxTotalTransitions:6000,horizonHours:24}
 const r=checked(f)
 near(r.search.direct.elapsedHours,6.25+200/3600)
 near(r.best.elapsedHours,5+200/3600)
 assert.equal(r.best.finalGeneratorLevel,3)
 assert.equal(r.best.dronePower.fuelUsed,12)
 assert.ok(!r.search.direct.commands.some(e=>e.type==='buyCoalUpgrade'))
 const sim=makeSim(f)
 near(sim.replay(r.search.direct.commands).state.dronePower.hours,f.goal.target)
})

test('The browser demo preserves its Gem reserve and distinguishes real elapsed and powered minutes',()=>{
 const f=droneFixture(),r=checked(f)
 near(r.best.elapsedHours,2000/3600)
 near(r.best.dronePower.hours,15/60)
 assert.equal(r.best.finalBalances.Gems,10)
 assert.equal(r.best.dronePower.fuelUsed,4)
 assert.equal(r.best.dronePower.fuelCrafted,3)
 assert.equal(r.best.dronePower.initialSeconds,100)
 f.search.reserves.Gems=11
 const blocked=runAccountPlan(f)
 assert.equal(blocked.status,'insufficient-resources')
 assert.match(blocked.search.reason,/1 more Gem/)
})

test('An explicit empty timer can come from the export. Other equipped suits stay outside this goal',()=>{
 const f=setup(200)
 Object.assign(f.exportData.stats,{is_drone_midas_equipped_and_fueled:false,is_drone_elixir_equipped:true,is_drone_elixir_equipped_and_fueled:true})
 delete f.scenario.generatorOnly.drone.fuelSeconds
 const sim=makeSim(f)
 assert.deepEqual(Object.keys(sim.initial.support.drones),['midas'])
 assert.equal(sim.initial.support.drones.midas.fuelSeconds,0)
 assert.equal(checked(f).best.dronePower.fuelUsed,1)
 f.scenario.generatorOnly.drone.fuelSeconds=300
 assert.equal(runAccountPlan(f).status,'blocked-by-information')
})
