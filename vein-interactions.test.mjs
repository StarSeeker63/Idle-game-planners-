import assert from 'node:assert/strict';
import {test} from 'node:test';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {createVeinModel} from './vein-production.js';
import {planAutomatically} from './autonomous-planner.js';
const near=(a,b)=>assert.ok(typeof a==='number'&&Math.abs(a-b)<1e-10*Math.max(1,Math.abs(b)),a+' != '+b);
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
const all=v=>({active:v,unattended:v,offline:v});
const curr={'Stone Vein':0,'Magma Vein':0};
const support={allowCandidate:true,chargeModel:'fluid-expected',fixedGrades:true,rechargeMultiplier:1,autoUnlocked:false,droneSlots:1,fuelDurationMultiplier:1,fuelBurnFactorByFloor:{16:1},cherryCharges:0,bombs:{},drones:{void:{unlocked:true,equipped:true,grade:0,fuelSeconds:3600}},generator:{enabled:false,capacity:0,coal:0,gems:0,fuelItems:0,coalPerGameHour:0,runs:all(false),hephaestusDiscount:false}};
const veins={model:'joint-full-clears-expected',temporaryEffects:'excluded',portalPolicy:'uniform-earlier-ore',saturationPolicy:'reject',baseVeinsPerNode:1,incomeMultiplier:1,goldenChance:0,rainbowChance:0,gleamingChance:0,rainbowMultiplier:20,gleamingMultiplier:5,zones:{'Stone Vein':{unlocked:true,doubleSpawn:false},'Magma Vein':{unlocked:true,doubleSpawn:false}}};
const portal={chance:1,baseMultiplier:2,goldenChance:0,goldenMultiplier:5,rainbowChance:0,rainbowMultiplier:5,galacticChance:0,galacticMultiplier:5};
const effects={nodesPerScreen:10,spawnMultiplier:15,goldenMultiplier:5,portal,morph:null};
const row={mode:'active',equipped:['void'],powered:['void'],fireRates:{},minDamage:0,status:'synthetic',conditions:{droneGrades:{void:0}},clearsPerGameHour:100,prePenaltyRates:{...cfg.balances,...curr},veinEffects:effects};
const idle={...row,powered:[],veinEffects:{...effects,portal:null}};
const base={...cfg,accessibleFloors:[16],resourceScope:[...cfg.resourceScope,...Object.keys(curr)],balances:{...cfg.balances,...curr},profiles:undefined,support,jointProfiles:{16:[row,idle]},supportActionSeconds:0,workshopUnlocked:false,veins};
test('portal destination uses earliest ore zone, including Runite, with source rarity and no duplicated natural ores',()=>{
 const sim=createSliceSimulator(base),p=sim.production(sim.initial);
 // Floor 16 is 50% Topaz (8), 50% Obsidian (9)? Verify pair table: floor 16 pair starts at 8.
 // Stone IDs 1..5, Magma 6..9. Uniform earlier ore.
 // Stone share .5*5/8+.5*5/9 = 85/144? 5/16+5/18=85/144.
 near(p.rates['Stone Vein'],200*85/144);
 near(p.rates['Magma Vein'],150*59/144);
 const s=sim.advance(sim.initial,1);near(s.balances['Stone Vein'],200*85/144);
 const after=sim.production(s);near(after.rates['Stone Vein'],0);near(after.rates['Magma Vein'],75);
});
test('nested portal tiers multiply income, not spawn probability; locked natural zone still yields earlier researched vein',()=>{
 const c={...base,veins:{...veins,zones:{...veins.zones,'Magma Vein':{unlocked:false,doubleSpawn:false}}},jointProfiles:{16:[{...row,veinEffects:{...effects,portal:{...portal,goldenChance:.5,rainbowChance:.5,galacticChance:.5}}},idle]}};
 const sim=createSliceSimulator(c);
 // E tier = .5+.5*5*(.5+.5*5*(.5+.5*5)) = 20.5.
 near(sim.production(sim.initial).rates['Stone Vein'],200*85/144*20.5);
 near(sim.production(sim.initial).rates['Magma Vein'],0);
});
test('vein seeker effective spawn and golden yield are selected from matched powered profile and change at fuel depletion',()=>{
 const su={...support,drones:{veinseeker:{unlocked:true,equipped:true,grade:0,fuelSeconds:1800}}};
 const powered={...row,equipped:['veinseeker'],powered:['veinseeker'],conditions:{droneGrades:{veinseeker:0}},veinEffects:{...effects,spawnMultiplier:30,goldenMultiplier:10,portal:null}};
 const unpowered={...powered,powered:[],veinEffects:{...effects,portal:null}};
 const sim=createSliceSimulator({...base,support:su,veins:{...veins,goldenChance:1},jointProfiles:{16:[powered,unpowered]}});
 near(sim.production(sim.initial).rates['Magma Vein'],1500);
 near(sim.advance(sim.initial,1).balances['Magma Vein'],937.5);
});
test('unknown effect profile, excessive node probability, mismatched powered portal or nonzero modeled wallet are rejected',()=>{
 const build=e=>createSliceSimulator({...base,jointProfiles:{16:[{...row,veinEffects:e},idle]}});
 for(const [e,pattern] of [[undefined,/vein effect/i],[{...effects,spawnMultiplier:1000},/saturation/i],[{...effects,portal:null},/portal/i]]){
  assert.throws(()=>{const sim=build(e);sim.production(sim.initial)},pattern);
 }
 assert.throws(()=>createSliceSimulator({...base,jointProfiles:{16:[{...row,prePenaltyRates:{...row.prePenaltyRates,'Stone Vein':1}},idle]}}),/exclude.*vein/i);
});
test('offline portal rates use the vein penalty and stop at offline cap',()=>{
 const sim=createSliceSimulator({...base,schedule:{active:0,unattended:0},initialOfflineGameHours:11.5,gameSpeed:2,support:{...support,drones:{void:{...support.drones.void,fuelSeconds:3600}}},jointProfiles:{16:[{...row,mode:'offline'},{...idle,mode:'offline'}]}});
 const end=sim.advance(sim.initial,2);near(end.balances['Stone Vein'],200*85/144*.85*.5);
});
test('natural model refuses Void even if current zone is locked',()=>{
 const natural={...veins,model:'natural-full-clears-expected',portalPolicy:'disabled',spawnMultiplier:15,goldenMultiplier:5,zones:{'Magma Vein':{unlocked:false,doubleSpawn:false}},minimumNodesByFloor:{}};
 const model=createVeinModel(natural,[16]);
 assert.throws(()=>model.rate({floor:16,mode:'active',speed:1,clearsPerGameHour:100,supportPlan:{equipped:['void'],fireRates:{}}}),/targeting/i);
});
test('portal production is available to automatic resource goal search',()=>{
 const sim=createSliceSimulator(base);const plan=planAutomatically({sim,goal:{kind:'resource',resource:'Stone Vein',target:50},depth:4,beamWidth:10,horizonHours:1});
 assert.equal(plan.status,'goal-reached');near(plan.best.elapsedHours,50/(200*85/144));
});
