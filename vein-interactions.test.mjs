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
 // Floor 16 is 50% Topaz (8), 50% Obsidian (9).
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

const morphSupport={...support,droneSlots:0,drones:{},bombs:{veinmorpher:{unlocked:true,charges:500,capacity:500,freeChance:0,rechargeEnabled:all(false),autoPerGameHour:all(0),manualPerGameHour:200}}};
const morph={castsPerScreen:2,morphChance:.1,forceGoldChance:.1,order:'morph-then-gold'};
const morphRow={...row,equipped:[],powered:[],fireRates:{veinmorpher:200},conditions:{droneGrades:{}},veinEffects:{...effects,portal:null,morph}};
const morphBase={...base,support:morphSupport,veins:{...veins,goldenChance:.2,rainbowChance:.1,gleamingChance:.25},jointProfiles:{16:[morphRow]}};
test('two manual casts preserve pre-rolled rainbow and repeated gold checks, and consume actual charges',()=>{
 const sim=createSliceSimulator(morphBase);
 // Initial natural p=.075. After two conversion rolls: .25075. Nongolden remaining regular:
 // ((.075+.925*.1)*.9 + .925*.9*.1)*.9 = .2106. Forced mass=.04015.
 // Gold pre-roll .2 gives multiplier 5*(.9+.1*20)=14.5; nongold forced cannot rainbow.
 // .2*.25075*14.5 + .8*(.2106+.04015*5) =1.056255; gleaming expectation 2.
 near(sim.production(sim.initial).rates['Magma Vein'],2112.51);
 const next=sim.advance(sim.initial,.5);near(next.support.charges.veinmorpher,400);near(next.balances['Magma Vein'],1056.255);
});
test('morph order is explicit: gold-before-morph cannot turn a newly converted non-golden node gold on the same cast',()=>{
 const sim=createSliceSimulator({...morphBase,jointProfiles:{16:[{...morphRow,veinEffects:{...morphRow.veinEffects,morph:{...morph,order:'gold-then-morph'}}}]}});
 // R after first .075*.9+.925*.1=.16; after second .16*.9+.8325*.1=.22725; F=.0235.
 // .2*.25075*14.5 + .8*(.22725+.0235*5)=1.002975; gleaming 2.
 near(sim.production(sim.initial).rates['Magma Vein'],2005.95);
});
test('manual morph rejects absent or mismatched cast coverage and combined Void effects',()=>{
 for(const patch of [{morph:null},{morph:{...morph,castsPerScreen:1}},{morph:{...morph,order:'unknown'}}]){
  assert.throws(()=>{const sim=createSliceSimulator({...morphBase,jointProfiles:{16:[{...morphRow,veinEffects:{...morphRow.veinEffects,...patch}}]}});sim.production(sim.initial)},/morph/i);
 }
 const both={...morphBase,support:{...morphSupport,droneSlots:1,drones:support.drones},jointProfiles:{16:[{...morphRow,equipped:['void'],powered:['void'],conditions:{droneGrades:{void:0}},veinEffects:{...morphRow.veinEffects,portal}}]}};
 assert.throws(()=>{const sim=createSliceSimulator(both);sim.production(sim.initial)},/morph/i);
});
test('manual Veinmorpher deployment cannot occur unattended or while offline',()=>{
 const no={...morphRow,mode:'offline',fireRates:{veinmorpher:0},veinEffects:{...morphRow.veinEffects,morph:null}};
 const sim=createSliceSimulator({...morphBase,schedule:{active:0,unattended:0},initialOfflineGameHours:0,jointProfiles:{16:[no]}});
 const next=sim.advance(sim.initial,1);near(next.support.charges.veinmorpher,500);
 // Natural=.75 veins/clear; expected quality 3.7*2=7.4, offline .85.
 near(next.balances['Magma Vein'],471.75);
});
