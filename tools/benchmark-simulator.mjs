// Reproducible synthetic benchmarks; no claim of live game throughput.
// Durations depend on the runner. Assert conservation and event counts,
// not a machine-dependent wall-clock speed threshold.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {prototypeFixture} from '../prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from '../account-import.js';
import {createSliceSimulator} from '../event-simulator.js';
import {planAutomatically} from '../autonomous-planner.js';
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+' != '+b);
const days=365,hours=days*24,sim=createSliceSimulator({...cfg,gameSpeed:2,schedule:{active:8,unattended:8,startHour:0},accessibleFloors:[16],workshopUnlocked:false});
let state=sim.initial,events=0,t=performance.now();
while(state.elapsedHours<hours){const next=sim.step(state,hours-state.elapsedHours);assert.ok(next.state.elapsedHours>state.elapsedHours);state=next.state;events++;assert.ok(events<=days*5)}
const eventMs=performance.now()-t,expected=days*(16*2*1000+12*.92*1000);
near(state.balances['Topaz.ore'],expected/2);near(state.balances['Obsidian.ore'],expected/2);near(state.balances['Demonite.ore'],0);
assert.equal(events,days*4);assert.equal(state.elapsedHours,hours);
const single=sim.advance(sim.initial,hours);assert.deepEqual(single,state);
console.log(JSON.stringify({benchmark:'synthetic-one-year',realHours:hours,events,elapsedMs:eventMs,totalOre:expected}));
const searchSim=createSliceSimulator(cfg);
t=performance.now();const result=planAutomatically({...f.search,sim:searchSim,goal:f.goal,maxTotalTransitions:25000,additionalWidths:[8,24]});const searchMs=performance.now()-t;
assert.equal(result.status,'goal-reached');near(result.best.elapsedHours,2.02);assert.ok(result.diagnostics.totalAttempted<=25000);
console.log(JSON.stringify({benchmark:'synthetic-workshop-search',elapsedMs:searchMs,attempted:result.diagnostics.totalAttempted,totalBudget:25000,elapsedGamePlanRealHours:result.best.elapsedHours,commands:result.best.commands.length,runs:[{width:1,attempted:result.greedy.attempted},{width:f.search.beamWidth,attempted:result.beam.attempted},...result.additional.map(r=>({width:r.width,attempted:r.result.attempted}))]}));
