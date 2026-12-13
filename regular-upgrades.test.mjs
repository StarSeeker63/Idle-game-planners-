import assert from 'node:assert/strict';
import {createRegularEngine} from './regular-upgrades.js';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {planAutomatically} from './autonomous-planner.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9*Math.max(1,Math.abs(b)),a+' != '+b);
// Synthetic observed-quote fixture: prices chosen ONLY to test transitions,
// not a claim of actual game costs.
const regular={allowCandidate:true,priceModel:'known-level-quotes',poolModel:'C04-additive',xpLevel:48,capBonus:0,otherAdditiveBonus:1,buySeconds:0,levels:{'regular.damage.1':0,'regular.damage.2':0},prices:{'regular.damage.1':{1:{status:'observed-price',costs:{'Runite.bar':3}},2:{status:'observed-price',costs:{'Runite.bar':5}}},'regular.damage.2':{1:{status:'observed-price',costs:{'Amethyst.bar':4}}}}};
const e=createRegularEngine(regular);near(e.pool(e.initial),2);assert.equal(e.quotes(e.initial).length,2);
const a=e.buy(e.initial,{'Runite.bar':8},'regular.damage.1');near(e.pool(a.state),2.1);assert.equal(a.wallet['Runite.bar'],5);
const b=e.buy(a.state,a.wallet,'regular.damage.1');near(e.pool(b.state),2.2);assert.equal(b.wallet['Runite.bar'],0);assert.ok(e.blockers(b.state).includes('Missing regular price regular.damage.1 level 3'));
assert.throws(()=>e.buy(b.state,b.wallet,'regular.damage.1'));const locked=createRegularEngine({...regular,xpLevel:31});assert.equal(locked.quotes(locked.initial).length,0);
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
const sim=createSliceSimulator({...cfg,resourceScope:[...cfg.resourceScope,'Runite.bar','Amethyst.bar'],balances:{...cfg.balances,'Runite.bar':8,'Amethyst.bar':4},regular});
const r=sim.replay([{type:'buyRegular',id:'regular.damage.1'},{type:'buyRegular',id:'regular.damage.1'},{type:'buyRegular',id:'regular.damage.2'}]).state;
near(r.pickaxeDamage,117.5);assert.equal(r.balances['Runite.bar'],0);assert.equal(r.balances['Amethyst.bar'],0);
const plan=planAutomatically({sim,goal:{kind:'damage',target:117.5},depth:5,horizonHours:1,beamWidth:30});assert.equal(plan.status,'goal-reached');near(plan.best.elapsedHours,0);near(sim.replay(plan.best.commands).state.pickaxeDamage,117.5);
assert.equal(sim.initial.balances['Runite.bar'],8);console.log('P5 regular observed-price purchase and damage pool passed');
