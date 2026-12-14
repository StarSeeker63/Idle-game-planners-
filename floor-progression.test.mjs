import assert from 'node:assert/strict';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {planAutomatically} from './autonomous-planner.js';
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
const profile={minDamage:0,status:'synthetic',active:{orePerGameHour:1000,clearsPerGameHour:30},unattended:{orePerGameHour:1000,clearsPerGameHour:30},offline:{orePerGameHour:1000,clearsPerGameHour:30}};
const progress={allowCandidate:true,unlockPolicy:'expected-clears-then-active-switch',highestFloor:15,confirmedGateThrough:17,initialClears:0,clearMultiplier:1,rounding:'ceil',countModes:['active']};
const base={...cfg,floor:15,accessibleFloors:[15],profiles:{15:[profile],16:[{...profile,active:{...profile.active,clearsPerGameHour:40}}],17:[profile]},floorProgress:progress};
const sim=createSliceSimulator(base),s=sim.initial;
assert.deepEqual(sim.actionInfo(s).accessibleFloors,[15]);
assert.throws(()=>sim.switchFloor(s,16));
const ev=sim.step(s,10);assert.equal(ev.event,'floor-clear-unlock');assert.equal(ev.state.elapsedHours,2.5);assert.equal(ev.state.floorProgress.highestFloor,16);assert.equal(ev.state.floor,15);
assert.deepEqual(sim.actionInfo(ev.state).accessibleFloors,[15,16]);assert.equal(ev.state.balances['Topaz.ore'],2000);
const a=sim.switchFloor(ev.state,16),b=sim.advance(a,2);assert.equal(b.floorProgress.highestFloor,17);assert.equal(b.floor,16);
assert.equal(sim.advance(b,10).floorProgress.highestFloor,17);
assert.throws(()=>sim.switchFloor(b,18));
const plan=planAutomatically({sim,goal:{kind:'floor',target:17},depth:6,beamWidth:30,horizonHours:12});
assert.equal(plan.status,'goal-reached');assert.equal(plan.best.elapsedHours,4.5);assert.equal(sim.replay(plan.best.commands).state.floorProgress.highestFloor,17);
const off=createSliceSimulator({...base,schedule:{active:1,unattended:0,startHour:1},initialOfflineGameHours:0});
assert.equal(off.advance(off.initial,23).floorProgress.clears,0);
assert.throws(()=>createSliceSimulator({...base,floorProgress:{...progress,confirmedGateThrough:43}}));
assert.throws(()=>createSliceSimulator({...base,floorProgress:{...progress,countModes:['active','offline']}}));
console.log('P5 expected frontier progression passed');
import {runAccountPlan} from './account-prototype.js'
const accountGoal={kind:'floor',target:17}
const floorInput=structuredClone(f)
floorInput.exportData.stats.floor_clear_requirement_multi=1
floorInput.accountOptions.highestFloor=15
floorInput.exportData.stats.current_floor=15
Object.assign(floorInput.scenario,{floor:15,accessibleFloors:[15],profiles:base.profiles,floorProgress:{...progress}})
delete floorInput.scenario.floorProgress.clearMultiplier
floorInput.goal=accountGoal
const accountPlan=runAccountPlan(floorInput)
assert.equal(accountPlan.status,'goal-reached',JSON.stringify(accountPlan.readiness))
assert.deepEqual(accountPlan.best.steps.filter(x=>x.unlockedFloor).map(x=>x.unlockedFloor),[16,17])
assert.equal(accountPlan.best.steps.at(-1).floorAfter,16)
assert.equal(accountPlan.best.finalFloorProgress.highestFloor,17)
const conflict=structuredClone(floorInput)
conflict.scenario.floorProgress.clearMultiplier=2
assert.equal(runAccountPlan(conflict).status,'blocked-by-information')
const beyond=runAccountPlan({...floorInput,goal:{kind:'floor',target:18}})
assert.match(beyond.readiness.missing.join(' '),/gate/)
const all=v=>({active:v,unattended:v,offline:v})
const support={allowCandidate:true,chargeModel:'fluid-expected',fixedGrades:true,rechargeMultiplier:1,autoUnlocked:false,
 droneSlots:0,fuelDurationMultiplier:1,fuelBurnFactorByFloor:{15:1,16:1,17:1},cherryCharges:0,bombs:{},drones:{},
 generator:{enabled:false,capacity:10,coal:0,gems:0,fuelItems:0,coalPerGameHour:0,runs:all(false),hephaestusDiscount:false}}
const jointProfiles=Object.fromEntries([15,16,17].map(floor=>[floor,[{mode:'active',equipped:[],powered:[],fireRates:{},minDamage:0,status:'synthetic',clearsPerGameHour:40,prePenaltyRates:cfg.balances}]]))
const combined=createSliceSimulator({...base,profiles:undefined,jointProfiles,support,supportActionSeconds:0})
const jointRoute=planAutomatically({sim:combined,goal:accountGoal,depth:6,horizonHours:8})
assert.equal(jointRoute.status,'goal-reached')
assert.equal(combined.replay(jointRoute.best.commands).state.floorProgress.highestFloor,17)
delete jointProfiles[15][0].clearsPerGameHour
assert.throws(()=>{const bad=createSliceSimulator({...base,profiles:undefined,jointProfiles,support,supportActionSeconds:0});bad.advance(bad.initial,1)},/clear rate/)
// When unattended clears finish a floor, only the next active window permits switching.
const unattended=createSliceSimulator({...base,schedule:{active:1,unattended:23,startHour:1},
 floorProgress:{...progress,countModes:['active','unattended']}})
const atUnlock=unattended.advance(unattended.initial,3)
assert.equal(atUnlock.floorProgress.highestFloor,16)
assert.equal(atUnlock.floor,15)
assert.throws(()=>unattended.switchFloor(atUnlock,16),/active/)
const nextActive=unattended.advance(atUnlock,20)
assert.equal(unattended.switchFloor(nextActive,16).floor,16)
