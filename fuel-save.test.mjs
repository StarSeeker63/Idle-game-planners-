import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSupportClock} from './support-system.js';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {planAutomatically} from './autonomous-planner.js';
const near=(a,b)=>assert.ok(typeof a==='number'&&Math.abs(a-b)<1e-10*Math.max(1,Math.abs(b)),a+' != '+b);
const all=v=>({active:v,unattended:v,offline:v});
const policy={model:'expected-debit-full-stock',startingChance:.25};
const support={allowCandidate:true,chargeModel:'fluid-expected',fixedGrades:true,rechargeMultiplier:1,autoUnlocked:false,droneSlots:1,fuelDurationMultiplier:1,fuelBurnFactorByFloor:{16:1},cherryCharges:0,bombs:{},drones:{midas:{unlocked:true,equipped:true,grade:0,fuelSeconds:0}},generator:{enabled:true,capacity:5000,coal:5000,gems:100,fuelItems:4,coalPerGameHour:0,runs:all(false),hephaestusDiscount:false},fuelSave:policy};
test('expected fuel saving reduces inventory debit, not duration or craft price',()=>{
 const e=createSupportClock(support),s=e.initial,info=e.refuelInfo(s,'midas');
 near(info.saveChance,.25);near(info.expectedDebitPerAttempt,.75);assert.equal(info.walletKind,'expected');
 const t=e.refuel(s,'midas',3);near(t.fuelItems,1.75);near(t.drones.midas.fuelSeconds,600);
 const u=e.makeFuel(t,1);near(u.fuelItems,2.75);near(u.coal,4950);near(u.gems,95);
 near(s.fuelItems,4);
 assert.throws(()=>e.refuel(t,'midas',2),/Unavailable fuel/);
 const conservative=createSupportClock({...support,fuelSave:undefined});near(conservative.refuel(conservative.initial,'midas',3).fuelItems,1);
});
test('fuel save coal investment uses additive percentage points and exact Coal price; existing fuel duration unchanged',()=>{
 const e=createSupportClock({...support,coalInvestment:{model:'C01-multiplicative-pool',generatorLevel:8,levels:{fuelSave:1},buySeconds:0}});
 const a=e.refuel(e.initial,'midas',1),q=e.coalQuotes(a).find(q=>q.id==='fuelSave');
 assert.equal(q.costs.Coal,3000);assert.equal(q.level,2);
 const b=e.buyCoal(a,'fuelSave');near(b.coal,2000);near(b.drones.midas.fuelSeconds,200);
 near(e.refuelInfo(b,'midas').saveChance,.26);
 const c=e.refuel(b,'midas',2);near(c.fuelItems,1.77);near(c.drones.midas.fuelSeconds,600);
});
test('fuel save chance rejects missing/invalid inputs and unmodeled overcap, and still needs a starting item at 100%',()=>{
 assert.throws(()=>createSupportClock({...support,fuelSave:{...policy,startingChance:undefined}}),/fuel save/i);
 assert.throws(()=>createSupportClock({...support,fuelSave:{...policy,startingChance:1.01}}),/probability/i);
 assert.throws(()=>createSupportClock({...support,fuelSave:undefined,coalInvestment:{model:'C01-multiplicative-pool',generatorLevel:8,levels:{fuelSave:0},buySeconds:0}}),/fuel save/i);
 assert.throws(()=>createSupportClock({...support,coalInvestment:{model:'C01-multiplicative-pool',generatorLevel:7,levels:{fuelSave:0},buySeconds:0}}),/locked/i);
 const e=createSupportClock({...support,fuelSave:{...policy,startingChance:1},generator:{...support.generator,fuelItems:1}});
 near(e.refuel(e.initial,'midas',1).fuelItems,1);
 const no=createSupportClock({...support,fuelSave:{...policy,startingChance:1},generator:{...support.generator,fuelItems:0}});
 assert.throws(()=>no.refuel(no.initial,'midas',1),/Unavailable fuel/);
});
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
test('known export percentage is normalized into the opt-in policy and contradictory input rejected',()=>{
 const a=importAccount({...f.exportData,stats:{...f.exportData.stats,coal_fuel_save_chance:25}},f.accountOptions);
 const c=prepareAccountSimulation(a,{...f.scenario,support:{...support,fuelSave:{model:'expected-debit-full-stock'}}});
 near(c.support.fuelSave.startingChance,.25);
 assert.throws(()=>prepareAccountSimulation(a,{...f.scenario,support:{...support,fuelSave:{...policy,startingChance:.5}}}),/conflicts with export/i);
});
test('simulator and planner may reinvest saved expected Fuel only under explicit policy',()=>{
 const s={...support,fuelSave:{...policy,startingChance:.5},generator:{...support.generator,fuelItems:1,gems:0,coal:0}};
 const rows=[[],['midas']].map(powered=>({mode:'active',equipped:['midas'],powered,fireRates:{},minDamage:0,status:'synthetic',prePenaltyRates:{...cfg.balances,'Topaz.ore':powered.length?3600:0}}));
 const sim=createSliceSimulator({...cfg,accessibleFloors:[16],support:s,profiles:undefined,jointProfiles:{16:rows},supportActionSeconds:0,workshopUnlocked:false});
 const t=sim.replay([{type:'refuel',id:'midas',count:1},{type:'wait',hours:200/3600}]).state;
 near(t.support.fuelItems,.5);near(t.balances['Topaz.ore'],200);
 assert.throws(()=>sim.replay([{type:'refuel',id:'midas',count:1}],t),/Unavailable fuel/);
 const plan=planAutomatically({sim,goal:{kind:'resource',resource:'Topaz.ore',target:200},depth:4,beamWidth:10,horizonHours:1});
 assert.equal(plan.status,'goal-reached');near(plan.best.elapsedHours,200/3600);
});
