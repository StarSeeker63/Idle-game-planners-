import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeWallet} from './economy-ledger.js';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {planAutomatically} from './autonomous-planner.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10*Math.max(1,Math.abs(b)),a+' != '+b);
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
const ids=['Virgo','Libra','Super Star'],curr=Object.fromEntries(ids.map(id=>[id,0]));
const profile={minDamage:0,status:'synthetic',active:{orePerGameHour:1000,clearsPerGameHour:100},unattended:{orePerGameHour:1000,clearsPerGameHour:100},offline:{orePerGameHour:1000,clearsPerGameHour:100}};
const stars={model:'full-clears-expected',temporaryEffects:'excluded',spawnPolicy:'reject-above-one',stargazingUnlocked:true,unlockedStars:['Virgo','Libra'],onlinePolicy:'external',offlinePolicy:'camp',autoCatchChance:.5,starSpawnMultiplier:10,superStarSpawnMultiplier:2,allStarMultiplier:2,regularYieldMultiplier:3,superYieldMultiplier:4};
const base={...cfg,floor:17,accessibleFloors:[17],resourceScope:[...cfg.resourceScope,...ids],balances:{...cfg.balances,...curr},currencyRates:{active:curr,unattended:curr,offline:curr},profiles:{17:[profile]},schedule:{active:0,unattended:0},initialOfflineGameHours:0,stars,workshopUnlocked:false};
const wish={...stars,onlinePolicy:'fixed-wish',offlinePolicy:'wish',wishUnlocked:true,wish:{star:'Virgo',rotation:'A'},activeCatchChance:1};
test('separate regular and Super Star wallets preserve unknown quantities',()=>{
 assert.equal(normalizeWallet().Virgo,null);assert.equal(normalizeWallet()['Super Star'],null);assert.equal(normalizeWallet({Virgo:3})['Super Star'],null);
});
test('offline camping produces each eligible star and adds Super Stars independently',()=>{
 const sim=createSliceSimulator(base),r=sim.production(sim.initial).rates;
 near(r.Virgo,10.2);near(r.Libra,10.2);near(r['Super Star'],.544);
 const end=sim.advance(sim.initial,24);near(end.balances.Virgo,122.4);near(end.balances['Super Star'],6.528);
 const double=createSliceSimulator({...base,stars:{...stars,regularYieldMultiplier:6}});near(double.production(double.initial).rates.Virgo,20.4);near(double.production(double.initial).rates['Super Star'],.544);
});
test('fixed wish uses manual catch online, auto catch unattended and full offline rate for target only',()=>{
 const sim=createSliceSimulator({...base,schedule:{active:1,unattended:1},stars:wish});
 const a=sim.production(sim.initial).rates;near(a.Virgo,120);near(a.Libra,0);near(a['Super Star'],3.2);
 const s1=sim.advance(sim.initial,1),u=sim.production(s1).rates;near(u.Virgo,60);near(u['Super Star'],1.6);
 const s2=sim.advance(s1,1),o=sim.production(s2).rates;near(o.Virgo,51);near(o.Libra,0);near(o['Super Star'],1.36);
 const plan=planAutomatically({sim,goal:{kind:'resource',resource:'Virgo',target:150},depth:3,beamWidth:10,horizonHours:2});assert.equal(plan.status,'goal-reached');near(plan.best.elapsedHours,1.5);
});
test('offline following scales by currently accessible rotations and excludes other stars',()=>{
 const sim=createSliceSimulator({...base,stars:{...stars,offlinePolicy:'follow',followUnlocked:true,followedStar:'Virgo'}});
 const r=sim.production(sim.initial).rates;near(r.Virgo,10.2);near(r.Libra,0);near(r['Super Star'],.272);
});
test('reject unknown collection stats, unsupported saturation and double-counted owned income',()=>{
 assert.throws(()=>createSliceSimulator({...base,stars:{...stars,autoCatchChance:undefined}}),/catch/i);
 assert.throws(()=>createSliceSimulator({...base,stars:{...stars,starSpawnMultiplier:51}}),/saturation/i);
 assert.throws(()=>createSliceSimulator({...base,currencyRates:{...base.currencyRates,offline:{...curr,Virgo:1}}}),/exclude.*star/i);
 assert.throws(()=>createSliceSimulator({...base,stars:{...stars,unlockedStars:['Unknown']}}),/star/i);
 assert.throws(()=>createSliceSimulator({...base,stars:{...wish,wishUnlocked:false}}),/wish/i);
});
test('external online income remains an explicit measured input',()=>{
 const sim=createSliceSimulator({...base,schedule:{active:24,unattended:0},currencyRates:{...base.currencyRates,active:{...curr,Virgo:7}}});
 near(sim.production(sim.initial).rates.Virgo,7);
});
test('C06 independent spawn and quality rolls include Novagiant combination without mixing regular and super spawns',()=>{
 const {regularYieldMultiplier,superYieldMultiplier,...rest}=stars;
 const rolls={model:'C06-independent-rolls',novagiantMultiplier:2,regular:{doubleChance:.2,tripleChance:.1,novaChance:.1,novaMultiplier:10,giantChance:.2,giantMultiplier:3,radiantChance:.05,radiantMultiplier:10},super:{tripleChance:.1,tenChance:.05,novaChance:.2,novaMultiplier:10,giantChance:.1,giantMultiplier:3,radiantChance:.1,radiantMultiplier:10}};
 const sim=createSliceSimulator({...base,stars:{...rest,rolls}});
 const r=sim.production(sim.initial).rates;near(r.Virgo,23.143392);near(r.Libra,23.143392);near(r['Super Star'],1.78047936);
 assert.throws(()=>createSliceSimulator({...base,stars:{...rest,rolls:{...rolls,regular:{...rolls.regular,tripleChance:1.1}}}}),/probability/i);
 assert.throws(()=>createSliceSimulator({...base,stars:{...stars,rolls}}),/yield/i);
});
test('a future floor is not an available initial wish location',()=>{
 const future={...base,floor:16,accessibleFloors:[16],profiles:{16:[profile],17:[profile]},schedule:{active:24,unattended:0},stars:wish,floorProgress:{allowCandidate:true,unlockPolicy:'expected-clears-then-active-switch',highestFloor:16,confirmedGateThrough:17,initialClears:0,clearMultiplier:1,rounding:'ceil',countModes:['active']}};
 assert.throws(()=>createSliceSimulator(future),/wish/i);
});
test('joint production owns star currency once and requires full clear evidence',()=>{
 const all=v=>({active:v,unattended:v,offline:v});
 const support={allowCandidate:true,chargeModel:'fluid-expected',fixedGrades:true,rechargeMultiplier:1,autoUnlocked:false,droneSlots:0,fuelDurationMultiplier:1,fuelBurnFactorByFloor:{17:1},cherryCharges:0,bombs:{},drones:{},generator:{enabled:false,capacity:0,coal:0,gems:0,fuelItems:0,coalPerGameHour:0,runs:all(false),hephaestusDiscount:false}};
 const row={mode:'offline',equipped:[],powered:[],fireRates:{},minDamage:0,status:'synthetic',clearsPerGameHour:100,prePenaltyRates:base.balances};
 const c={...base,support,profiles:undefined,jointProfiles:{17:[row]},supportActionSeconds:0};
 const sim=createSliceSimulator(c);near(sim.production(sim.initial).rates.Virgo,10.2);
 assert.throws(()=>createSliceSimulator({...c,jointProfiles:{17:[{...row,prePenaltyRates:{...row.prePenaltyRates,'Super Star':1}}]}}),/exclude.*star/i);
 const missing=createSliceSimulator({...c,jointProfiles:{17:[{...row,clearsPerGameHour:undefined}]}});
 assert.throws(()=>missing.production(missing.initial),/full clears/i);
});
