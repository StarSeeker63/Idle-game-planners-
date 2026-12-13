import assert from 'node:assert/strict';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {discoverActions,planAutomatically} from './autonomous-planner.js';
// Synthetic finite graph, not a game model. At width one, node 3 is generated
// then pruned on the first layer; it must be eligible when reached again.
const states=Object.fromEntries([1,2,3,4].map(f=>[f,{floor:f,elapsedHours:0,pickaxeDamage:100,balances:{Gold:f===4?1:0}}]));
const edges={1:[1,2,3],2:[2,3],3:[3,4],4:[4]};
const graph={initial:states[1],evidence:{status:'synthetic graph'},wallet:s=>s.balances,
 actionInfo:s=>({accessibleFloors:edges[s.floor],mode:'active',untilBoundary:24,switchSeconds:0,craftSeconds:0,buySeconds:0,recipes:[],workshopQuote:null}),
 production:()=>({untilBoundary:24,untilCap:Infinity,untilSupport:Infinity,rates:{Gold:0}}),
 replay:(commands,start=states[1])=>{let s=start;const trace=[];for(const e of commands){if(e.type!=='switch'||!edges[s.floor].includes(e.floor))throw Error('Invalid graph edge');s=states[e.floor];trace.push(s)}return {state:s,trace}}
};
const g=planAutomatically({sim:graph,goal:{kind:'resource',resource:'Gold',target:1},beamWidth:1,depth:3,horizonHours:0});
assert.equal(g.status,'goal-reached');assert.deepEqual(g.best.commands.map(e=>e.floor),[2,3,4]);
// Real simulator's narrow synthetic resource scenario; enumerate every
// generated sequence through depth two, not all continuous-time policies.
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
const sim=createSliceSimulator({...cfg,workshopUnlocked:false,accessibleFloors:[15,16],floor:16,floorSwitchSeconds:36});
const goal={kind:'resource',resource:'Topaz.ore',target:100},horizonHours=1,depth=2;
let exact=Infinity;
function exhaustive(s,remaining){if(s.balances['Topaz.ore']>=100-1e-10){exact=Math.min(exact,s.elapsedHours);return}if(!remaining)return;
 for(const a of discoverActions(sim,s,goal,{remainingHours:horizonHours-s.elapsedHours}).actions){const next=sim.replay(a.events,s).state;exhaustive(next,remaining-1)}}
exhaustive(sim.initial,depth);
const result=planAutomatically({sim,goal,horizonHours,depth,beamWidth:20,additionalWidths:[2,4,8]});
assert.equal(result.status,'goal-reached');assert.ok(Math.abs(result.best.elapsedHours-exact)<1e-10);assert.ok(Math.abs(exact-.135)<1e-10);
assert.equal(result.additional.length,3);
const retained=planAutomatically({sim,goal,horizonHours,depth,beamWidth:1,maxTransitions:1,incumbentCommands:result.best.commands});
assert.equal(retained.status,'goal-reached');assert.equal(retained.best.elapsedHours,result.best.elapsedHours);
assert.throws(()=>planAutomatically({sim,goal,horizonHours,depth,incumbentCommands:[]}));
assert.throws(()=>planAutomatically({sim,goal,horizonHours,depth,additionalWidths:[999]}));
console.log('P5 pruned-state reconsideration, tiny exact comparator and incumbent retention passed');
